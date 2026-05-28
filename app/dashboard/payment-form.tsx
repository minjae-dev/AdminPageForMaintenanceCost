"use client";

import { createCheckoutSession, type StripeActionResult } from "@/app/actions/stripe";
import { zodResolver } from "@hookform/resolvers/zod";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

type PaymentFormProps = {
  minAmount: number;
  maxAmount: number;
  canPay: boolean;
  isAutoPayEnabled: boolean;
};

export function PaymentForm({
  minAmount,
  maxAmount,
  canPay,
  isAutoPayEnabled,
}: PaymentFormProps) {
  const [serverError, setServerError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const schema = z.object({
    amount: z.coerce
      .number()
      .min(minAmount, `최소 결제 금액은 $${minAmount.toFixed(2)} 입니다.`)
      .max(maxAmount, `최대 결제 금액은 $${maxAmount.toFixed(2)} 입니다.`),
  });

  type PaymentFormValues = z.infer<typeof schema>;

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<PaymentFormValues>({
    resolver: zodResolver(schema),
    defaultValues: { amount: maxAmount },
  });

  const onSubmit = (values: PaymentFormValues) => {
    if (!canPay) {
      setServerError("현재 미납 관리비가 없어 결제가 비활성화되어 있습니다.");
      return;
    }

    setServerError(null);
    const formData = new FormData();
    formData.set("amount", String(values.amount));

    startTransition(async () => {
      const result: StripeActionResult = await createCheckoutSession(formData);
      if (result?.error) {
        setServerError(result.error);
      }
    });
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <h2 className="mb-4 text-lg font-semibold text-slate-900">결제하기</h2>
      {canPay ? (
        <div className="mb-4 space-y-1">
          <p className="text-sm text-slate-600">
            결제 가능 범위: ${minAmount.toFixed(2)} ~ ${maxAmount.toFixed(2)}
          </p>
          {isAutoPayEnabled && (
            <p className="text-xs text-indigo-700">
              자동이체 활성화 상태에서는 수동 결제가 미납금에만 적용됩니다.
            </p>
          )}
        </div>
      ) : (
        <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          현재 관리비를 완납하셨습니다. 다음 청구 전까지 결제할 금액이 없습니다.
        </div>
      )}

      {serverError && (
        <div
          role="alert"
          className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {serverError}
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div>
          <label htmlFor="amount" className="mb-1 block text-sm font-medium text-slate-700">
            결제 금액 (USD)
          </label>
          <input
            id="amount"
            type="number"
            step="0.01"
            min={minAmount}
            max={maxAmount}
            disabled={!canPay || isPending}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
            {...register("amount")}
          />
          {errors.amount && (
            <p className="mt-1 text-sm text-red-600">{errors.amount.message}</p>
          )}
        </div>

        <button
          type="submit"
          disabled={!canPay || isPending}
          className="w-full rounded-lg bg-green-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-green-700 disabled:opacity-50"
        >
          {!canPay ? "완납 상태" : isPending ? "Stripe로 이동 중..." : "Stripe 결제"}
        </button>
      </form>
    </div>
  );
}
