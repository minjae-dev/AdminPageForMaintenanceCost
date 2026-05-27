import { authOptions } from "@/auth";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  let session = null;

  try {
    session = await getServerSession(authOptions);
  } catch (error) {
    console.error("Failed to read server session on home page:", error);
  }

  if (session) {
    redirect("/dashboard");
  }
  redirect("/login");
}
