"use server";

import { authOptions } from "@/auth";
import { prisma } from "@/lib/prisma";
import { Prisma, Role } from "@prisma/client";
import bcrypt from "bcryptjs";
import { credentialsSignIn } from "@/lib/credentials-signin";
import { redirect } from "next/navigation";
import { z } from "zod";

const registerSchema = z.object({
  name: z.string().min(1, "이름을 입력해주세요."),
  email: z.string().email("올바른 이메일을 입력해주세요."),
  password: z.string().min(8, "비밀번호는 8자 이상이어야 합니다."),
  householdId: z.string().min(1, "세대 번호를 입력해주세요."),
});

const loginSchema = z.object({
  email: z.string().email("올바른 이메일을 입력해주세요."),
  password: z.string().min(1, "비밀번호를 입력해주세요."),
});

export type AuthActionResult = { error?: string };

export async function register(formData: FormData): Promise<AuthActionResult> {
  const parsed = registerSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    password: formData.get("password"),
    householdId: formData.get("householdId"),
  });

  if (!parsed.success) {
    return { error: parsed.error.errors[0]?.message ?? "입력값이 올바르지 않습니다." };
  }

  const { name, email, password, householdId } = parsed.data;
  const normalizedEmail = email.trim().toLowerCase();

  const adminWithEmail = await prisma.user.findFirst({
    where: { email: normalizedEmail, role: Role.ADMIN },
  });
  if (adminWithEmail) {
    return { error: "접근 불가" };
  }

  const existingUser = await prisma.user.findUnique({
    where: { email: normalizedEmail },
  });
  if (existingUser) {
    return { error: "이미 등록된 이메일입니다." };
  }

  try {
    await prisma.$transaction(async (tx) => {
      const staging = await tx.importedHouseholdData.findFirst({
        where: {
          householdId,
          email: normalizedEmail,
          isMatched: false,
        },
      });

      if (!staging) {
        throw new Error("STAGING_NOT_FOUND");
      }

      await tx.household.upsert({
        where: { id: householdId },
        create: {
          id: householdId,
          unpaidBalance: staging.unpaidBalance,
          monthlyFee: new Prisma.Decimal("36.00"),
        },
        update: {},
      });

      const hash = await bcrypt.hash(password, 12);
      await tx.user.create({
        data: {
          name,
          email: normalizedEmail,
          password: hash,
          householdId,
          role: Role.USER,
        },
      });

      const updated = await tx.importedHouseholdData.updateMany({
        where: { id: staging.id, isMatched: false },
        data: { isMatched: true },
      });

      if (updated.count === 0) {
        throw new Error("ALREADY_MATCHED");
      }
    });
  } catch (err) {
    if (err instanceof Error) {
      if (err.message === "STAGING_NOT_FOUND") {
        return { error: "등록되지 않은 세대 정보입니다." };
      }
      if (err.message === "ALREADY_MATCHED") {
        return { error: "이미 등록된 세대 정보입니다." };
      }
    }
    throw err;
  }

  const signInResult = await credentialsSignIn(normalizedEmail, password);
  if (signInResult.error) {
    return { error: signInResult.error };
  }

  redirect("/dashboard");
}

export async function login(formData: FormData): Promise<AuthActionResult> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return { error: parsed.error.errors[0]?.message ?? "입력값이 올바르지 않습니다." };
  }

  const email = parsed.data.email.trim().toLowerCase();
  const { password } = parsed.data;

  const signInResult = await credentialsSignIn(email, password);
  if (signInResult.error) {
    return { error: signInResult.error };
  }

  redirect("/dashboard");
}

export async function logout() {
  redirect("/api/auth/signout?callbackUrl=" + encodeURIComponent("/login"));
}
