"use server";

import { authOptions } from "@/auth";
import { prisma } from "@/lib/prisma";
import { stripe } from "@/lib/stripe";
import { Prisma } from "@prisma/client";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { z } from "zod";

export type StripeActionResult = { error?: string };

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

  const maxAmount =
    Number(household.unpaidBalance) + Number(household.monthlyFee);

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

  const appUrl =
    process.env.NEXT_PUBLIC_APP_URL ?? process.env.NEXTAUTH_URL ?? "http://localhost:3000";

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
