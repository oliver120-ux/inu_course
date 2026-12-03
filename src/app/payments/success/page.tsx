'use client';

import React, { useEffect, useState, useRef, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useCart } from '@/contexts/CartContext';
import { Loader2, CheckCircle2, AlertTriangle, ArrowRight } from 'lucide-react';

function SuccessContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const paymentKey = searchParams.get('paymentKey');
  const orderId = searchParams.get('orderId');
  const amount = searchParams.get('amount');

  const { refreshCart, showToast } = useCart();

  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successInfo, setSuccessInfo] = useState<{
    orderId: string;
    amount: number;
    paymentMethod?: string;
  } | null>(null);

  const confirmCalledRef = useRef<boolean>(false);

  useEffect(() => {
    async function confirmPayment() {
      if (!paymentKey || !orderId || !amount) {
        setErrorMsg('결제 승인 파라미터가 유효하지 않습니다.');
        setLoading(false);
        return;
      }

      if (confirmCalledRef.current) return;
      confirmCalledRef.current = true;

      try {
        setLoading(true);
        const res = await fetch('/api/payments/confirm', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            paymentKey,
            orderId,
            amount: Number(amount),
          }),
        });

        const data = await res.json();

        if (!res.ok) {
          setErrorMsg(data.message || '결제 승인 처리에 실패했습니다.');
          setLoading(false);
          return;
        }

        setSuccessInfo({
          orderId: data.orderId || orderId,
          amount: data.amount || Number(amount),
          paymentMethod: data.paymentMethod,
        });
        setLoading(false);

        // CartContext 새로고침 (뱃지 숫자 0으로 초기화)
        await refreshCart();

        // 토스트 표시 후 1.5초 후 /orders로 이동
        showToast('수강 신청이 완료되었습니다!');
        setTimeout(() => {
          router.replace('/orders');
        }, 1500);
      } catch (err: any) {
        console.error('Error confirming payment:', err);
        setErrorMsg(err.message || '결제 승인 중 오류가 발생했습니다.');
        setLoading(false);
      }
    }

    confirmPayment();
  }, [paymentKey, orderId, amount, refreshCart, showToast, router]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#f4f4f6] flex flex-col items-center justify-center p-4">
        <div className="p-8 rounded-3xl bg-white border border-zinc-200/90 shadow-xl flex flex-col items-center gap-4 text-center max-w-sm animate-in fade-in duration-300">
          <Loader2 className="w-9 h-9 text-blue-600 animate-spin" />
          <div className="space-y-1.5">
            <h3 className="text-base font-bold text-zinc-900 tracking-tight">
              결제를 확인하고 있습니다...
            </h3>
            <p className="text-xs text-zinc-500 leading-relaxed">
              토스페이먼츠와 통신하여 결제 승인 및 주문 상태를 확정하고 있습니다. 잠시만 기다려 주세요.
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (errorMsg) {
    return (
      <div className="min-h-screen bg-[#f4f4f6] flex flex-col items-center justify-center p-4">
        <div className="p-8 rounded-3xl bg-white border border-zinc-200 shadow-xl flex flex-col items-center gap-4 text-center max-w-sm">
          <div className="w-14 h-14 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center">
            <AlertTriangle className="w-7 h-7" />
          </div>
          <div className="space-y-1.5">
            <h3 className="text-base font-bold text-zinc-900">결제 승인 실패</h3>
            <p className="text-xs text-rose-600 leading-relaxed">{errorMsg}</p>
          </div>
          <div className="flex items-center gap-2 w-full pt-2">
            <button
              type="button"
              onClick={() => router.replace('/')}
              className="flex-1 py-2.5 px-4 rounded-xl bg-zinc-900 text-white text-xs font-semibold shadow-xs"
            >
              메인으로 이동
            </button>
            <button
              type="button"
              onClick={() => router.replace('/orders')}
              className="flex-1 py-2.5 px-4 rounded-xl border border-zinc-200 text-zinc-700 text-xs font-semibold hover:bg-zinc-50"
            >
              주문내역 보기
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f4f4f6] flex flex-col items-center justify-center p-4">
      <div className="p-8 rounded-3xl bg-white border border-zinc-200/90 shadow-2xl flex flex-col items-center gap-5 text-center max-w-md w-full animate-in zoom-in-95 duration-200">
        <div className="w-16 h-16 rounded-3xl bg-zinc-900 text-white flex items-center justify-center shadow-lg">
          <CheckCircle2 className="w-9 h-9 text-emerald-400" />
        </div>

        <div className="space-y-1">
          <h2 className="text-xl font-bold tracking-tight text-zinc-900">
            결제가 완료되었습니다!
          </h2>
          <p className="text-xs text-zinc-500">
            수강신청이 성공적으로 접수되었습니다. 곧 주문내역으로 이동합니다...
          </p>
        </div>

        <div className="w-full p-4 rounded-2xl bg-zinc-50 border border-zinc-200 text-left space-y-2 text-xs">
          <div className="flex items-center justify-between pb-2 border-b border-zinc-200">
            <span className="text-zinc-500">주문번호</span>
            <span className="font-mono font-bold text-zinc-900 bg-zinc-200/70 px-2 py-0.5 rounded-md">
              {successInfo?.orderId}
            </span>
          </div>
          <div className="flex items-center justify-between text-zinc-600">
            <span className="text-zinc-500">결제금액</span>
            <span className="font-extrabold text-zinc-950 text-sm">
              {successInfo?.amount.toLocaleString()}원
            </span>
          </div>
          {successInfo?.paymentMethod && (
            <div className="flex items-center justify-between text-zinc-600">
              <span className="text-zinc-500">결제수단</span>
              <span className="font-medium text-zinc-800">{successInfo.paymentMethod}</span>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => router.replace('/orders')}
          className="w-full py-3.5 px-4 rounded-2xl bg-zinc-900 hover:bg-black text-white text-xs font-semibold shadow-sm transition-colors flex items-center justify-center gap-1.5"
        >
          <span>주문내역 바로가기</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}

export default function PaymentSuccessPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#f4f4f6] flex items-center justify-center">
          <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
        </div>
      }
    >
      <SuccessContent />
    </Suspense>
  );
}
