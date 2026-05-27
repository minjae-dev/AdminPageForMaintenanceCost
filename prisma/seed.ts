import { PrismaClient, Role } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const adminEmail = process.env.SEED_ADMIN_EMAIL ?? "admin@homepaypro.local";
  const adminPassword = process.env.SEED_ADMIN_PASSWORD ?? "Admin123!";

  await prisma.household.upsert({
    where: { id: "ADMIN-HQ" },
    create: {
      id: "ADMIN-HQ",
      unpaidBalance: 0,
      monthlyFee: 36,
    },
    update: {},
  });

  const hash = await bcrypt.hash(adminPassword, 12);

  await prisma.user.upsert({
    where: { email: adminEmail },
    create: {
      name: "Admin",
      email: adminEmail,
      password: hash,
      role: Role.ADMIN,
      householdId: "ADMIN-HQ",
    },
    update: {
      password: hash,
      role: Role.ADMIN,
      householdId: "ADMIN-HQ",
    },
  });

  console.log(`Seeded admin user: ${adminEmail}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
