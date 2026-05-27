import { authOptions } from "@/auth";
import { Role } from "@prisma/client";
import { getServerSession } from "next-auth";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LogoutButton } from "./logout-button";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  let session = null;
  try {
    session = await getServerSession(authOptions);
  } catch (error) {
    console.error("Failed to read dashboard session:", error);
  }

  if (!session?.user) {
    redirect("/login");
  }

  return (
    <div className="min-h-screen">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4">
          <div className="flex items-center gap-4">
            <Link href="/dashboard" className="text-lg font-bold text-slate-900">
              Home-Pay-Pro
            </Link>
            {session.user.role === Role.ADMIN && (
              <Link
                href="/admin"
                className="text-sm font-medium text-blue-600 hover:underline"
              >
                관리자
              </Link>
            )}
          </div>
          <div className="flex items-center gap-4">
            <span className="text-sm text-slate-600">
              {session.user.name ?? session.user.email}
            </span>
            <LogoutButton />
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-8">{children}</main>
    </div>
  );
}
