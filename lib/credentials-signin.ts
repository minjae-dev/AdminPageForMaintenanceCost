import { cookies } from "next/headers";

function parseSetCookie(setCookie: string): {
  name: string;
  value: string;
  options: Record<string, string | boolean | number | Date>;
} | null {
  const parts = setCookie.split(";").map((p) => p.trim());
  const [nameValue, ...attrs] = parts;
  const eq = nameValue.indexOf("=");
  if (eq === -1) return null;

  const name = nameValue.slice(0, eq);
  const value = nameValue.slice(eq + 1);
  const options: Record<string, string | boolean | number | Date> = {};

  for (const attr of attrs) {
    const [key, val] = attr.includes("=")
      ? attr.split("=").map((s) => s.trim())
      : [attr, "true"];
    const lower = key.toLowerCase();
    if (lower === "httponly") options.httpOnly = true;
    else if (lower === "secure") options.secure = true;
    else if (lower === "path") options.path = val;
    else if (lower === "max-age") options.maxAge = Number(val);
    else if (lower === "expires") options.expires = new Date(val);
    else if (lower === "samesite") options.sameSite = val as "lax" | "strict" | "none";
  }

  return { name, value, options };
}

export async function credentialsSignIn(
  email: string,
  password: string,
): Promise<{ error?: string }> {
  const baseUrl =
    process.env.NEXTAUTH_URL ??
    process.env.NEXT_PUBLIC_APP_URL ??
    "http://localhost:3000";

  const cookieStore = await cookies();
  const cookieHeader = cookieStore
    .getAll()
    .map((c) => c.name + "=" + c.value)
    .join("; ");

  const csrfRes = await fetch(baseUrl + "/api/auth/csrf", {
    headers: cookieHeader ? { Cookie: cookieHeader } : {},
    cache: "no-store",
  });

  if (!csrfRes.ok) {
    return { error: "로그인에 실패했습니다." };
  }

  const { csrfToken } = (await csrfRes.json()) as { csrfToken: string };

  const signInRes = await fetch(baseUrl + "/api/auth/callback/credentials", {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      ...(cookieHeader ? { Cookie: cookieHeader } : {}),
    },
    body: new URLSearchParams({
      csrfToken,
      email,
      password,
      callbackUrl: baseUrl + "/dashboard",
      json: "true",
    }),
    cache: "no-store",
  });

  const setCookies =
    typeof signInRes.headers.getSetCookie === "function"
      ? signInRes.headers.getSetCookie()
      : signInRes.headers.get("set-cookie")
        ? [signInRes.headers.get("set-cookie")!]
        : [];

  for (const raw of setCookies) {
    const parsed = parseSetCookie(raw);
    if (!parsed) continue;
    const isSessionCookie = parsed.name.includes("session-token");
    if (!isSessionCookie) continue;
    cookieStore.set(parsed.name, parsed.value, parsed.options);
  }

  cookieStore.delete("next-auth.callback-url");
  cookieStore.delete("__Secure-next-auth.callback-url");

  let body: { error?: string; url?: string } = {};
  try {
    body = await signInRes.json();
  } catch {
    return { error: "로그인에 실패했습니다." };
  }

  if (body.error) {
    return { error: "이메일 또는 비밀번호가 올바르지 않습니다." };
  }

  return {};
}
