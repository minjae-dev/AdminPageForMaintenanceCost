"use client";

import { useState } from "react";

type HouseholdRow = {
  id: string;
  address: string | null;
  unpaidBalance: string;
  monthlyFee: string;
  userCount: number;
};

type AdminClientProps = {
  householdCount: number;
  totalUnpaid: string;
  paymentCount: number;
  households: HouseholdRow[];
  payments: {
    id: string;
    householdId: string;
    userLabel: string;
    amount: string;
    status: "PENDING" | "SUCCESS" | "FAILED";
    stripeSessionId: string;
    createdAt: string;
  }[];
};

export function AdminClient({
  householdCount,
  totalUnpaid,
  paymentCount,
  households,
  payments,
}: AdminClientProps) {
  const [uploadMessage, setUploadMessage] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [cancelingPaymentId, setCancelingPaymentId] = useState<string | null>(null);

  const handleCancelPayment = async (paymentId: string) => {
    const ok = window.confirm("이 결제를 취소(환불)하시겠습니까? 세대 미납 잔액이 복구됩니다.");
    if (!ok) return;

    setActionMessage(null);
    setActionError(null);
    setCancelingPaymentId(paymentId);

    try {
      const res = await fetch("/api/admin/payments/cancel", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paymentId }),
      });

      const data = await res.json();
      if (!res.ok) {
        setActionError(data.error ?? "결제 취소에 실패했습니다.");
      } else {
        setActionMessage("결제를 취소(환불)하고 미납 잔액을 복구했습니다.");
        window.location.reload();
      }
    } catch {
      setActionError("결제 취소 처리 중 오류가 발생했습니다.");
    } finally {
      setCancelingPaymentId(null);
    }
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadMessage(null);
    setUploadError(null);
    setIsUploading(true);

    const formData = new FormData();
    formData.append("file", file);

    try {
      const res = await fetch("/api/admin/upload-excel", {
        method: "POST",
        credentials: "include",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setUploadError(data.error ?? "업로드에 실패했습니다.");
      } else {
        setUploadMessage(`${data.inserted}건의 세대 데이터가 등록되었습니다.`);
        window.location.reload();
      }
    } catch {
      setUploadError("업로드 중 오류가 발생했습니다.");
    } finally {
      setIsUploading(false);
      e.target.value = "";
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">관리자</h1>
        <p className="mt-1 text-sm text-slate-600">
          Excel 업로드 후 입주민이 회원가입할 수 있습니다.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm text-slate-500">세대 수</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">{householdCount}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm text-slate-500">총 미납 잔액</p>
          <p className="mt-1 text-2xl font-bold text-red-600">${totalUnpaid}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm text-slate-500">결제 건수</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">{paymentCount}</p>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="mb-4 text-lg font-semibold text-slate-900">Excel 업로드</h2>
        <p className="mb-4 text-sm text-slate-600">
          컬럼: Unit, Owner, Email, Balance (또는 동등한 헤더)
        </p>
        <input
          type="file"
          accept=".xlsx,.xls"
          onChange={handleUpload}
          disabled={isUploading}
          className="block w-full text-sm text-slate-600 file:mr-4 file:rounded-lg file:border-0 file:bg-blue-50 file:px-4 file:py-2 file:text-sm file:font-semibold file:text-blue-700 hover:file:bg-blue-100"
        />
        {isUploading && (
          <p className="mt-2 text-sm text-slate-500">업로드 중...</p>
        )}
        {uploadMessage && (
          <p className="mt-2 text-sm text-green-700">{uploadMessage}</p>
        )}
        {uploadError && (
          <p className="mt-2 text-sm text-red-600">{uploadError}</p>
        )}
        <div className="mt-4">
          <a
            href="/api/admin/export"
            className="inline-flex rounded-lg bg-slate-800 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-900"
          >
            CSV보내기
          </a>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="mb-4 text-lg font-semibold text-slate-900">세대 목록</h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="pb-3 pr-4 font-medium">세대 ID</th>
                <th className="pb-3 pr-4 font-medium">주소</th>
                <th className="pb-3 pr-4 font-medium">미납</th>
                <th className="pb-3 pr-4 font-medium">월 관리비</th>
                <th className="pb-3 font-medium">사용자 수</th>
              </tr>
            </thead>
            <tbody>
              {households.map((h) => (
                <tr key={h.id} className="border-b border-slate-100">
                  <td className="py-3 pr-4 font-medium">{h.id}</td>
                  <td className="py-3 pr-4">{h.address ?? "—"}</td>
                  <td className="py-3 pr-4 text-red-600">
                    ${Number(h.unpaidBalance).toFixed(2)}
                  </td>
                  <td className="py-3 pr-4">
                    ${Number(h.monthlyFee).toFixed(2)}
                  </td>
                  <td className="py-3">{h.userCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="mb-4 text-lg font-semibold text-slate-900">최근 결제</h2>
        <p className="mb-4 text-sm text-slate-600">
          완료된 결제는 관리자에서 취소(환불)할 수 있습니다.
        </p>

        {actionMessage && (
          <p className="mb-3 text-sm text-green-700">{actionMessage}</p>
        )}
        {actionError && (
          <p className="mb-3 text-sm text-red-600">{actionError}</p>
        )}

        <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="pb-3 pr-4 font-medium">일시</th>
                <th className="pb-3 pr-4 font-medium">세대</th>
                <th className="pb-3 pr-4 font-medium">사용자</th>
                <th className="pb-3 pr-4 font-medium">금액</th>
                <th className="pb-3 pr-4 font-medium">상태</th>
                <th className="pb-3 pr-4 font-medium">세션</th>
                <th className="pb-3 font-medium">관리</th>
              </tr>
            </thead>
            <tbody>
              {payments.map((p) => {
                const canCancel = p.status === "SUCCESS";
                return (
                  <tr key={p.id} className="border-b border-slate-100">
                    <td className="py-3 pr-4 text-slate-600">
                      {new Date(p.createdAt).toLocaleString("ko-KR")}
                    </td>
                    <td className="py-3 pr-4 font-medium">{p.householdId}</td>
                    <td className="py-3 pr-4">{p.userLabel}</td>
                    <td className="py-3 pr-4">${Number(p.amount).toFixed(2)}</td>
                    <td className="py-3 pr-4">
                      {p.status === "SUCCESS"
                        ? "완료"
                        : p.status === "PENDING"
                          ? "대기"
                          : "실패/취소"}
                    </td>
                    <td className="py-3 pr-4 font-mono text-xs text-slate-500">
                      {p.stripeSessionId}
                    </td>
                    <td className="py-3">
                      <button
                        type="button"
                        onClick={() => handleCancelPayment(p.id)}
                        disabled={!canCancel || cancelingPaymentId === p.id}
                        className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {cancelingPaymentId === p.id ? "처리 중..." : "결제 취소"}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
