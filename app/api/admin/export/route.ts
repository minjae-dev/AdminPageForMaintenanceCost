import { authOptions } from "@/auth";
import { prisma } from "@/lib/prisma";
import { Role } from "@prisma/client";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";

function escapeCsv(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return "";
  const str = String(value);
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user || session.user.role !== Role.ADMIN) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const households = await prisma.household.findMany({
    include: {
      _count: { select: { users: true } },
      payments: {
        orderBy: { createdAt: "desc" },
        take: 1,
        select: { createdAt: true },
      },
    },
    orderBy: { id: "asc" },
  });

  const header =
    "id,address,unpaidBalance,monthlyFee,userCount,lastPaymentAt";
  const lines = households.map((h) => {
    const lastPaymentAt = h.payments[0]?.createdAt?.toISOString() ?? "";
    return [
      escapeCsv(h.id),
      escapeCsv(h.address),
      escapeCsv(h.unpaidBalance.toString()),
      escapeCsv(h.monthlyFee.toString()),
      escapeCsv(h._count.users),
      escapeCsv(lastPaymentAt),
    ].join(",");
  });

  const csv = [header, ...lines].join("\n");

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv",
      "Content-Disposition": 'attachment; filename="households_export.csv"',
    },
  });
}
