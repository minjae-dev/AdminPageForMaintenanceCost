"use server";

import { authOptions } from "@/auth";
import { prisma } from "@/lib/prisma";
import { stripe } from "@/lib/stripe";
import { Prisma } from "@prisma/client";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import type Stripe from "stripe";
import { z } from "zod";

export type StripeActionResult = { error?: string };

function isNextRedirectError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "digest" in error &&
    typeof (error as { digest?: unknown }).digest === "string" &&
    (error as { digest: string }).digest.startsWith("NEXT_REDIRECT;")
  );
}

function getAppUrl() {
  return (
    process.env.NEXT_PUBLIC_APP_URL ??
    process.env.NEXTAUTH_URL ??
    "http://localhost:3000"
  );
}

function getNextMonthlyAnchorUnix(dayOfMonth: number): number {
  const now = new Date();
  let target = new Date(
    now.getFullYear(),
    now.getMonth(),
    dayOfMonth,
    9,
    0,
    0,
    0,
  );

  if (target <= now) {
    target = new Date(
      now.getFullYear(),
      now.getMonth() + 1,
      dayOfMonth,
      9,
      0,
      0,
      0,
    );
  }

  return Math.floor(target.getTime() / 1000);
}

async function getOrCreateStripeCustomer(params: {
  householdId: string;
  name?: string | null;
  email?: string | null;
  currentCustomerId?: string | null;
}) {
  if (params.currentCustomerId) {
    try {
      const existing = await stripe.customers.retrieve(params.currentCustomerId);
      if (!("deleted" in existing && existing.deleted)) {
        return params.currentCustomerId;
      }
    } catch {
      // 기존 customer id가 더 이상 유효하지 않으면 새로 생성
    }
  }

  const customer = await stripe.customers.create({
    email: params.email ?? undefined,
    name: params.name ?? undefined,
    metadata: { householdId: params.householdId },
  });

  return customer.id;
}

export async function createCheckoutSession(
  formData: FormData,
): Promise<StripeActionResult> {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    redirect("/login");
  }

  const household = await prisma.household.findUnique({
    where: { id: session.user.householdId },
  });

  if (!household) {
    return { error: "세대 정보를 찾을 수 없습니다." };
  }

  if (Number(household.unpaidBalance) <= 0) {
    return { error: "현재 미납 관리비가 없어 결제할 수 없습니다." };
  }

  const maxAmount = household.autoPayEnabled
    ? Number(household.unpaidBalance)
    : Number(household.unpaidBalance) + Number(household.monthlyFee);

  const amountSchema = z.coerce
    .number()
    .min(0.5, "최소 결제 금액은 $0.50 입니다.")
    .max(maxAmount, "최대 결제 금액은 $" + maxAmount.toFixed(2) + " 입니다.");

  const parsed = amountSchema.safeParse(formData.get("amount"));
  if (!parsed.success) {
    return {
      error: parsed.error.errors[0]?.message ?? "결제 금액이 올바르지 않습니다.",
    };
  }

  const amount = Math.round(parsed.data * 100) / 100;
  const amountDecimal = new Prisma.Decimal(amount.toFixed(2));

  const pendingId = "pending_" + crypto.randomUUID().replace(/-/g, "");

  const payment = await prisma.payment.create({
    data: {
      userId: session.user.id,
      householdId: session.user.householdId,
      amount: amountDecimal,
      stripeSessionId: pendingId,
      status: "PENDING",
    },
  });

  const appUrl = getAppUrl();

  let checkoutUrl: string;

  try {
    const checkoutSession = await stripe.checkout.sessions.create({
      mode: "payment",
      payment_method_types: ["card"],
      line_items: [
        {
          price_data: {
            currency: "usd",
            product_data: {
              name: "Home-Pay-Pro — Unit " + session.user.householdId,
            },
            unit_amount: Math.round(amount * 100),
          },
          quantity: 1,
        },
      ],
      success_url: appUrl + "/dashboard?success=true",
      cancel_url: appUrl + "/dashboard?canceled=true",
      metadata: {
        paymentId: payment.id,
        userId: session.user.id,
        householdId: session.user.householdId,
        amount: amount.toFixed(2),
      },
    });

    await prisma.payment.update({
      where: { id: payment.id },
      data: { stripeSessionId: checkoutSession.id },
    });

    if (!checkoutSession.url) {
      return { error: "결제 세션을 생성하지 못했습니다." };
    }

    checkoutUrl = checkoutSession.url;
  } catch {
    await prisma.payment.update({
      where: { id: payment.id },
      data: { status: "FAILED" },
    });
    return { error: "결제 세션 생성 중 오류가 발생했습니다." };
  }

  redirect(checkoutUrl);
}

export async function startAutoPaySubscription(
  formData?: FormData,
): Promise<StripeActionResult> {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    redirect("/login");
  }

  const billingDaySchema = z.coerce
    .number()
    .int("출금일은 정수여야 합니다.")
    .min(1, "출금일은 1일 이상이어야 합니다.")
    .max(28, "출금일은 28일 이하여야 합니다.");

  const billingDayParsed = billingDaySchema.safeParse(
    formData?.get("billingDay") ?? 5,
  );

  if (!billingDayParsed.success) {
    return { error: billingDayParsed.error.errors[0]?.message ?? "출금일이 올바르지 않습니다." };
  }

  const billingDay = billingDayParsed.data;
  const billingAnchorUnix = getNextMonthlyAnchorUnix(billingDay);

  const household = await prisma.household.findUnique({
    where: { id: session.user.householdId },
    select: {
      id: true,
      monthlyFee: true,
      autoPayEnabled: true,
      stripeCustomerId: true,
    },
  });

  if (!household) {
    return { error: "세대 정보를 찾을 수 없습니다." };
  }

  if (household.autoPayEnabled) {
    return { error: "이미 자동이체가 활성화되어 있습니다." };
  }

  const monthlyFee = Number(household.monthlyFee);
  if (!Number.isFinite(monthlyFee) || monthlyFee <= 0) {
    return { error: "월 관리비가 올바르지 않아 자동이체를 설정할 수 없습니다." };
  }

  try {
    const customerId = await getOrCreateStripeCustomer({
      householdId: household.id,
      name: session.user.name,
      email: session.user.email,
      currentCustomerId: household.stripeCustomerId,
    });

    await prisma.household.update({
      where: { id: household.id },
      data: { stripeCustomerId: customerId },
    });

    const checkoutParams: Stripe.Checkout.SessionCreateParams = {
      mode: "subscription",
      customer: customerId,
      payment_method_types: ["card"],
      subscription_data: {
        billing_cycle_anchor: billingAnchorUnix,
        proration_behavior: "none",
      },
      line_items: [
        {
          price_data: {
            currency: "usd",
            product_data: {
              name: "Home-Pay-Pro 월 자동이체 — Unit " + household.id,
            },
            recurring: { interval: "month" },
            unit_amount: Math.round(monthlyFee * 100),
          },
          quantity: 1,
        },
      ],
      success_url: getAppUrl() + "/dashboard?autopay=enabled",
      cancel_url: getAppUrl() + "/dashboard?autopay=canceled",
      metadata: {
        householdId: household.id,
        userId: session.user.id,
        autoPay: "true",
        billingDay: String(billingDay),
      },
    };

    const checkoutSession = await stripe.checkout.sessions.create(checkoutParams);

    if (!checkoutSession.url) {
      return { error: "자동이체 신청 세션을 생성하지 못했습니다." };
    }

    redirect(checkoutSession.url);
  } catch (error) {
    if (isNextRedirectError(error)) {
      throw error;
    }

    console.error("startAutoPaySubscription failed:", error);

    if (error instanceof Error) {
      return { error: `자동이체 신청 중 오류가 발생했습니다. (${error.message})` };
    }

    return { error: "자동이체 신청 중 오류가 발생했습니다." };
  }
}

export async function cancelAutoPaySubscription(): Promise<StripeActionResult> {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    redirect("/login");
  }

  const household = await prisma.household.findUnique({
    where: { id: session.user.householdId },
    select: {
      id: true,
      autoPayEnabled: true,
      stripeSubscriptionId: true,
    },
  });

  if (!household) {
    return { error: "세대 정보를 찾을 수 없습니다." };
  }

  if (!household.autoPayEnabled) {
    return { error: "자동이체가 활성화되어 있지 않습니다." };
  }

  try {
    if (household.stripeSubscriptionId) {
      await stripe.subscriptions.cancel(household.stripeSubscriptionId);
    }

    await prisma.household.update({
      where: { id: household.id },
      data: {
        autoPayEnabled: false,
        stripeSubscriptionId: null,
      },
    });

    return {};
  } catch {
    return { error: "자동이체 해지 중 오류가 발생했습니다." };
  }
}
