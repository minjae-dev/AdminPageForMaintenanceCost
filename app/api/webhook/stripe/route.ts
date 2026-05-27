import { prisma } from "@/lib/prisma";
import { stripe } from "@/lib/stripe";
import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import type Stripe from "stripe";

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

  if (event.type !== "checkout.session.completed") {
    return NextResponse.json({ received: true });
  }

  const session = event.data.object as Stripe.Checkout.Session;
  const paymentId = session.metadata?.paymentId;
  const householdId = session.metadata?.householdId;
  const amount = session.metadata?.amount;

  if (!paymentId || !householdId || !amount) {
    return NextResponse.json({ received: true });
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

  return NextResponse.json({ received: true });
}
