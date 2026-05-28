import { prisma } from "@/lib/prisma";
import { stripe } from "@/lib/stripe";
import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import type Stripe from "stripe";

async function handleOneTimeCheckoutSessionCompleted(session: Stripe.Checkout.Session) {
  const paymentId = session.metadata?.paymentId;
  const householdId = session.metadata?.householdId;
  const amount = session.metadata?.amount;

  if (!paymentId || !householdId || !amount) {
    return;
  }

  await prisma.$transaction(async (tx) => {
    const payment = await tx.payment.findUnique({ where: { id: paymentId } });
    if (!payment || payment.status !== "PENDING") return;

    const metaAmount = new Prisma.Decimal(amount);
    if (!payment.amount.equals(metaAmount)) return;

    await tx.household.update({
      where: { id: householdId },
      data: { unpaidBalance: { decrement: metaAmount } },
    });

    await tx.payment.update({
      where: { id: paymentId },
      data: { status: "SUCCESS" },
    });
  });
}

async function handleSubscriptionCheckoutSessionCompleted(session: Stripe.Checkout.Session) {
  const householdId = session.metadata?.householdId;
  const customerId = typeof session.customer === "string" ? session.customer : null;
  const subscriptionId =
    typeof session.subscription === "string" ? session.subscription : null;

  if (!householdId || !customerId || !subscriptionId) {
    return;
  }

  await prisma.household.update({
    where: { id: householdId },
    data: {
      autoPayEnabled: true,
      stripeCustomerId: customerId,
      stripeSubscriptionId: subscriptionId,
    },
  });
}

async function handleInvoicePaid(invoice: Stripe.Invoice) {
  const customerId = typeof invoice.customer === "string" ? invoice.customer : null;
  if (!customerId) return;

  const paidAmount = new Prisma.Decimal((invoice.amount_paid / 100).toFixed(2));
  if (paidAmount.lte(0)) return;

  const stripeReference =
    (typeof invoice.payment_intent === "string" ? invoice.payment_intent : null) ??
    `invoice_${invoice.id}`;

  const household = await prisma.household.findUnique({
    where: { stripeCustomerId: customerId },
    select: { id: true, autoPayEnabled: true },
  });

  if (!household || !household.autoPayEnabled) {
    return;
  }

  const householdUser = await prisma.user.findFirst({
    where: { householdId: household.id },
    select: { id: true },
    orderBy: { createdAt: "asc" },
  });

  if (!householdUser) {
    return;
  }

  await prisma.$transaction(async (tx) => {
    const existing = await tx.payment.findUnique({ where: { stripeSessionId: stripeReference } });
    if (existing) return;

    await tx.payment.create({
      data: {
        userId: householdUser.id,
        householdId: household.id,
        amount: paidAmount,
        stripeSessionId: stripeReference,
        status: "SUCCESS",
      },
    });

    await tx.household.update({
      where: { id: household.id },
      data: { unpaidBalance: { decrement: paidAmount } },
    });
  });
}

async function handleSubscriptionDisabled(event: Stripe.Event) {
  const subscription = event.data.object as Stripe.Subscription;
  const subscriptionId = subscription.id;

  await prisma.household.updateMany({
    where: { stripeSubscriptionId: subscriptionId },
    data: {
      autoPayEnabled: false,
      stripeSubscriptionId: null,
    },
  });
}

async function handleSubscriptionUpdated(event: Stripe.Event) {
  const subscription = event.data.object as Stripe.Subscription;
  if (
    subscription.status === "canceled" ||
    subscription.cancel_at_period_end === true
  ) {
    await handleSubscriptionDisabled(event);
  }
}

export async function POST(req: Request) {
  const body = await req.text();
  const signature = req.headers.get("stripe-signature");

  if (!signature) {
    return NextResponse.json({ error: "Missing signature" }, { status: 400 });
  }

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(
      body,
      signature,
      process.env.STRIPE_WEBHOOK_SECRET!,
    );
  } catch {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  if (event.type === "checkout.session.completed") {
    const session = event.data.object as Stripe.Checkout.Session;
    if (session.mode === "subscription") {
      await handleSubscriptionCheckoutSessionCompleted(session);
    } else {
      await handleOneTimeCheckoutSessionCompleted(session);
    }
  }

  if (event.type === "invoice.paid") {
    await handleInvoicePaid(event.data.object as Stripe.Invoice);
  }

  if (event.type === "customer.subscription.deleted") {
    await handleSubscriptionDisabled(event);
  }

  if (event.type === "customer.subscription.updated") {
    await handleSubscriptionUpdated(event);
  }

  return NextResponse.json({ received: true });
}
