import { prisma } from "@/lib/prisma";
import { AdminClient } from "./admin-client";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const [householdCount, unpaidAgg, paymentCount, households, recentPayments] =
    await Promise.all([
      prisma.household.count(),
      prisma.household.aggregate({ _sum: { unpaidBalance: true } }),
      prisma.payment.count(),
      prisma.household.findMany({
        include: { _count: { select: { users: true } } },
        orderBy: { id: "asc" },
      }),
      prisma.payment.findMany({
        orderBy: { createdAt: "desc" },
        take: 30,
        include: {
          user: {
            select: { email: true, name: true },
          },
        },
      }),
    ]);

  const totalUnpaid = Number(unpaidAgg._sum.unpaidBalance ?? 0).toFixed(2);

  const householdRows = households.map((h) => ({
    id: h.id,
    address: h.address,
    unpaidBalance: h.unpaidBalance.toString(),
    monthlyFee: h.monthlyFee.toString(),
    userCount: h._count.users,
  }));

  const paymentRows = recentPayments.map((p) => ({
    id: p.id,
    householdId: p.householdId,
    userLabel: p.user.name ?? p.user.email ?? "-",
    amount: p.amount.toString(),
    status: p.status,
    stripeSessionId: p.stripeSessionId,
    createdAt: p.createdAt.toISOString(),
  }));

  return (
    <AdminClient
      householdCount={householdCount}
      totalUnpaid={totalUnpaid}
      paymentCount={paymentCount}
      households={householdRows}
      payments={paymentRows}
    />
  );
}
