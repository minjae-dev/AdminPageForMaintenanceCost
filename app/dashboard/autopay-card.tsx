"use client";

import {
    cancelAutoPaySubscription,
    startAutoPaySubscription,
    type StripeActionResult,
} from "@/app/actions/stripe";
import { useState, useTransition } from "react";

type AutoPayCardProps = {
  isEnabled: boolean;
  monthlyFee: number;
};

export function AutoPayCard({ isEnabled, monthlyFee }: AutoPayCardProps) {
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [billingDay, setBillingDay] = useState("5");
  const [isPending, startTransition] = useTransition();

  const onEnable = () => {
    setMessage(null);
    setError(null);

    startTransition(async () => {
      const formData = new FormData();
      formData.set("billingDay", billingDay);

      const result: StripeActionResult = await startAutoPaySubscription(formData);
      if (result?.error) {
        setError(result.error);
      }
    });
  };

  const onDisable = () => {
    setMessage(null);
    setError(null);

    startTransition(async () => {
      const result: StripeActionResult = await cancelAutoPaySubscription();
      if (result?.error) {
        setError(result.error);
        return;
      }

      setMessage("자동이체가 해지되었습니다.");
      window.location.reload();
    });
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <h2 className="mb-2 text-lg font-semibold text-slate-900">자동이체</h2>
      <p className="mb-4 text-sm text-slate-600">
        월 관리비 ${monthlyFee.toFixed(2)}를 매달 자동 결제합니다.
      </p>

      <div className="mb-4">
        {isEnabled ? (
          <span className="inline-flex rounded-full bg-emerald-100 px-3 py-1 text-xs font-medium text-emerald-700">
            활성화됨
          </span>
        ) : (
          <span className="inline-flex rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700">
            비활성화됨
          </span>
        )}
      </div>

      {message && <p className="mb-3 text-sm text-emerald-700">{message}</p>}
      {error && <p className="mb-3 text-sm text-red-600">{error}</p>}

      {isEnabled ? (
        <button
          type="button"
          onClick={onDisable}
          disabled={isPending}
          className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
        >
          {isPending ? "해지 처리 중..." : "자동이체 해지"}
        </button>
      ) : (
        <div className="space-y-3">
          <div>
            <label htmlFor="billingDay" className="mb-1 block text-sm font-medium text-slate-700">
              출금일 (매월)
            </label>
            <select
              id="billingDay"
              value={billingDay}
              onChange={(e) => setBillingDay(e.target.value)}
              disabled={isPending}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            >
              {Array.from({ length: 28 }, (_, idx) => String(idx + 1)).map((day) => (
                <option key={day} value={day}>
                  매월 {day}일
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={onEnable}
            disabled={isPending}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            {isPending ? "Stripe로 이동 중..." : "자동이체 신청"}
          </button>
        </div>
      )}
    </div>
  );
}
