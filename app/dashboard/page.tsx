import { authOptions } from "@/auth";
import { prisma } from "@/lib/prisma";
import { stripe } from "@/lib/stripe";
import { PaymentStatus } from "@prisma/client";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { AutoPayCard } from "./autopay-card";
import { PaymentForm } from "./payment-form";

export const dynamic = "force-dynamic";

async function reconcileRecentPendingPayments(userId: string, householdId: string) {
  const pendingPayments = await prisma.payment.findMany({
    where: {
      userId,
      status: "PENDING",
      stripeSessionId: { startsWith: "cs_" },
    },
    orderBy: { createdAt: "desc" },
    take: 10,
  });

  for (const payment of pendingPayments) {
    try {
      const session = await stripe.checkout.sessions.retrieve(payment.stripeSessionId);
      const isPaid = session.status === "complete" && session.payment_status === "paid";
      if (!isPaid) continue;

      await prisma.$transaction(async (tx) => {
        const current = await tx.payment.findUnique({ where: { id: payment.id } });
        if (!current || current.status !== "PENDING") return;

        await tx.household.update({
          where: { id: householdId },
          data: { unpaidBalance: { decrement: current.amount } },
        });

        await tx.payment.update({
          where: { id: payment.id },
          data: { status: "SUCCESS" },
        });
      });
    } catch {
      continue;
    }
  }
}

async function reconcileAutoPayStatus(householdId: string) {
  const household = await prisma.household.findUnique({
    where: { id: householdId },
    select: {
      id: true,
      autoPayEnabled: true,
      stripeCustomerId: true,
      stripeSubscriptionId: true,
    },
  });

  if (!household?.stripeCustomerId) {
    return;
  }

  try {
    let activeSubscriptionId: string | null = null;

    if (household.stripeSubscriptionId) {
      const subscription = await stripe.subscriptions.retrieve(
        household.stripeSubscriptionId,
      );

      if (["active", "trialing", "past_due"].includes(subscription.status)) {
        activeSubscriptionId = subscription.id;
      }
    }

    if (!activeSubscriptionId) {
      const subs = await stripe.subscriptions.list({
        customer: household.stripeCustomerId,
        status: "all",
        limit: 10,
      });

      const active = subs.data.find((sub) =>
        ["active", "trialing", "past_due"].includes(sub.status),
      );

      if (active) {
        activeSubscriptionId = active.id;
      }
    }

    if (activeSubscriptionId && !household.autoPayEnabled) {
      await prisma.household.update({
        where: { id: household.id },
        data: {
          autoPayEnabled: true,
          stripeSubscriptionId: activeSubscriptionId,
        },
      });
    }

    if (!activeSubscriptionId && household.autoPayEnabled) {
      await prisma.household.update({
        where: { id: household.id },
        data: {
          autoPayEnabled: false,
          stripeSubscriptionId: null,
        },
      });
    }
  } catch {
    // Stripe 조회 실패 시 대시보드 렌더링은 계속 진행
  }
}

function StatusBadge({ status }: { status: PaymentStatus }) {
  const styles: Record<PaymentStatus, string> = {
    PENDING: "bg-amber-100 text-amber-800",
    SUCCESS: "bg-green-100 text-green-800",
    FAILED: "bg-red-100 text-red-800",
  };
  const labels: Record<PaymentStatus, string> = {
    PENDING: "대기",
    SUCCESS: "완료",
    FAILED: "실패",
  };
  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${styles[status]}`}
    >
      {labels[status]}
    </span>
  );
}

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ success?: string; canceled?: string; autopay?: string }>;
}) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    redirect("/login");
  }

  await reconcileRecentPendingPayments(session.user.id, session.user.householdId);
  await reconcileAutoPayStatus(session.user.householdId);

  const params = await searchParams;

  const household = await prisma.household.findUnique({
    where: { id: session.user.householdId },
  });

  if (!household) {
    return (
      <p className="text-red-600">세대 정보를 찾을 수 없습니다.</p>
    );
  }

  const payments = await prisma.payment.findMany({
    where: { userId: session.user.id },
    orderBy: { createdAt: "desc" },
    take: 20,
  });

  const unpaidBalance = Number(household.unpaidBalance);
  const monthlyFee = Number(household.monthlyFee);
  const rawMaxAmount = household.autoPayEnabled
    ? unpaidBalance
    : unpaidBalance + monthlyFee;
  const maxAmount = Math.max(0, rawMaxAmount);
  const minAmount = 0.5;
  const canPay = unpaidBalance > 0 && maxAmount >= minAmount;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">대시보드</h1>
        <p className="mt-1 text-sm text-slate-600">세대 관리비 및 결제 내역</p>
      </div>

      {params.success === "true" && (
        <div
          role="status"
          className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800"
        >
          결제가 완료되었습니다. 잔액이 곧 반영됩니다.
        </div>
      )}

      {params.canceled === "true" && (
        <div
          role="status"
          className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800"
        >
          결제가 취소되었습니다.
        </div>
      )}

      {params.autopay === "enabled" && household.autoPayEnabled && (
        <div
          role="status"
          className="rounded-lg border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm text-indigo-800"
        >
          자동이체가 활성화되었습니다.
        </div>
      )}

      {params.autopay === "enabled" && !household.autoPayEnabled && (
        <div
          role="status"
          className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700"
        >
          자동이체 신청이 접수되었습니다. 상태 반영에 잠시 시간이 걸릴 수 있습니다.
        </div>
      )}

      {params.autopay === "canceled" && (
        <div
          role="status"
          className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800"
        >
          자동이체 신청이 취소되었습니다.
        </div>
      )}

      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="mb-4 text-lg font-semibold text-slate-900">세대 정보</h2>
        <dl className="grid gap-3 sm:grid-cols-2">
          <div>
            <dt className="text-sm text-slate-500">세대 번호</dt>
            <dd className="font-medium text-slate-900">{household.id}</dd>
          </div>
          <div>
            <dt className="text-sm text-slate-500">주소</dt>
            <dd className="font-medium text-slate-900">
              {household.address ?? "—"}
            </dd>
          </div>
          <div>
            <dt className="text-sm text-slate-500">미납 잔액</dt>
            <dd
              className={`font-semibold ${unpaidBalance > 0 ? "text-red-600" : "text-green-600"}`}
            >
              ${unpaidBalance.toFixed(2)}
            </dd>
          </div>
          <div>
            <dt className="text-sm text-slate-500">월 관리비</dt>
            <dd className="font-medium text-slate-900">
              ${monthlyFee.toFixed(2)}
            </dd>
          </div>
        </dl>
      </div>

      <AutoPayCard isEnabled={household.autoPayEnabled} monthlyFee={monthlyFee} />

      <PaymentForm
        minAmount={minAmount}
        maxAmount={maxAmount}
        canPay={canPay}
        isAutoPayEnabled={household.autoPayEnabled}
      />

      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="mb-4 text-lg font-semibold text-slate-900">결제 내역</h2>
        {payments.length === 0 ? (
          <p className="text-sm text-slate-500">결제 내역이 없습니다.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[400px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="pb-3 pr-4 font-medium">금액</th>
                  <th className="pb-3 pr-4 font-medium">상태</th>
                  <th className="pb-3 font-medium">일시</th>
                </tr>
              </thead>
              <tbody>
                {payments.map((p) => (
                  <tr key={p.id} className="border-b border-slate-100">
                    <td className="py-3 pr-4 font-medium">
                      ${Number(p.amount).toFixed(2)}
                    </td>
                    <td className="py-3 pr-4">
                      <StatusBadge status={p.status} />
                    </td>
                    <td className="py-3 text-slate-600">
                      {p.createdAt.toLocaleString("ko-KR")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
