import { authOptions } from "@/auth";
import { parseHouseholdRowsFromBuffer } from "@/lib/excel";
import { prisma } from "@/lib/prisma";
import { Role } from "@prisma/client";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user || session.user.role !== Role.ADMIN) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const formData = await req.formData();
  const file = formData.get("file");

  if (!file || !(file instanceof File)) {
    return NextResponse.json({ error: "No file uploaded" }, { status: 400 });
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const rows = parseHouseholdRowsFromBuffer(buffer);

  if (rows.length === 0) {
    return NextResponse.json(
      { error: "No valid rows found in spreadsheet" },
      { status: 400 },
    );
  }

  await prisma.importedHouseholdData.deleteMany({
    where: { isMatched: false },
  });

  const result = await prisma.importedHouseholdData.createMany({
    data: rows,
    skipDuplicates: true,
  });

  return NextResponse.json({
    success: true,
    inserted: result.count,
  });
}
