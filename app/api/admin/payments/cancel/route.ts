import { authOptions } from "@/auth";
import { prisma } from "@/lib/prisma";
import { stripe } from "@/lib/stripe";
import { Role } from "@prisma/client";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user || session.user.role !== Role.ADMIN) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await req.json().catch(() => null)) as { paymentId?: string } | null;
  const paymentId = body?.paymentId?.trim();

  if (!paymentId) {
    return NextResponse.json({ error: "paymentId is required" }, { status: 400 });
  }

  const payment = await prisma.payment.findUnique({
    where: { id: paymentId },
    select: {
      id: true,
      amount: true,
      status: true,
      stripeSessionId: true,
      householdId: true,
    },
  });

  if (!payment) {
    return NextResponse.json({ error: "결제 정보를 찾을 수 없습니다." }, { status: 404 });
  }

  if (payment.status !== "SUCCESS") {
    return NextResponse.json({ error: "완료된 결제만 취소할 수 있습니다." }, { status: 400 });
  }

  if (!payment.stripeSessionId.startsWith("cs_")) {
    return NextResponse.json({ error: "Stripe 결제 세션 정보가 올바르지 않습니다." }, { status: 400 });
  }

  let checkoutSession;
  try {
    checkoutSession = await stripe.checkout.sessions.retrieve(payment.stripeSessionId);
  } catch {
    return NextResponse.json({ error: "Stripe 세션 조회에 실패했습니다." }, { status: 502 });
  }

  if (checkoutSession.payment_status !== "paid") {
    return NextResponse.json({ error: "아직 결제 완료되지 않은 건입니다." }, { status: 400 });
  }

  const paymentIntentId =
    typeof checkoutSession.payment_intent === "string"
      ? checkoutSession.payment_intent
      : checkoutSession.payment_intent?.id;

  if (!paymentIntentId) {
    return NextResponse.json({ error: "환불 가능한 결제 정보가 없습니다." }, { status: 400 });
  }

  try {
    await stripe.refunds.create({
      payment_intent: paymentIntentId,
      metadata: {
        source: "admin_cancel",
        paymentId: payment.id,
        householdId: payment.householdId,
      },
    });
  } catch {
    return NextResponse.json({ error: "Stripe 환불 처리에 실패했습니다." }, { status: 502 });
  }

  await prisma.$transaction(async (tx) => {
    const current = await tx.payment.findUnique({
      where: { id: payment.id },
      select: { status: true, amount: true, householdId: true },
    });

    if (!current || current.status !== "SUCCESS") {
      return;
    }

    await tx.household.update({
      where: { id: current.householdId },
      data: { unpaidBalance: { increment: current.amount } },
    });

    await tx.payment.update({
      where: { id: payment.id },
      data: { status: "FAILED" },
    });
  });

  return NextResponse.json({ success: true });
}
