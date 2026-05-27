import { Suspense } from "react";
import { LoginForm } from "./login-form";

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-8 shadow-sm">
          <p className="text-slate-600">로딩 중...</p>
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
