import { Prisma } from "@prisma/client";
import * as XLSX from "xlsx";

export type NormalizedHouseholdRow = {
  householdId: string;
  ownerName: string;
  email: string;
  unpaidBalance: Prisma.Decimal;
};

export function parseHouseholdRowsFromBuffer(buffer: Buffer): NormalizedHouseholdRow[] {
  const workbook = XLSX.read(buffer, { type: "buffer" });
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) return [];

  const ws = workbook.Sheets[sheetName];
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws);
  const parsed: NormalizedHouseholdRow[] = [];
  for (const row of rawRows) {
    const householdId = String(
      row.Unit ?? row.unitNumber ?? row["Unit Number"] ?? "",
    ).trim();
    const ownerName = String(
      row.Owner ?? row.Name ?? row.ownerName ?? "",
    ).trim();
    const email = String(row.Email ?? row.email ?? "")
      .trim()
      .toLowerCase();
    const balanceRaw =
      row.Balance ?? row.unpaidBalance ?? row["Unpaid Balance"] ?? 0;
    const balanceNum = Number(balanceRaw);
    const unpaidBalance = new Prisma.Decimal(
      Number.isFinite(balanceNum) ? balanceNum.toFixed(2) : "0.00",
    );

    if (!householdId || !ownerName || !email) continue;

    parsed.push({ householdId, ownerName, email, unpaidBalance });
  }

  return parsed;
}
