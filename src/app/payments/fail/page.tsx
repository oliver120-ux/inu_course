'use client';

import React, { useEffect, useRef, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { XCircle, ShoppingBag, ArrowLeft, RefreshCw, Loader2 } from 'lucide-react';

function FailContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const code = searchParams.get('code') || 'PAYMENT_FAILED';
  const message = searchParams.get('message') || '결제가 취소되었거나 승인되지 않았습니다.';
  const orderId = searchParams.get('orderId');

  const updateCalledRef = useRef<boolean>(false);

  // 해당 주문을 'failed'로 업데이트
  useEffect(() => {
    async function markOrderFailed() {
      if (!orderId || updateCalledRef.current) return;
      updateCalledRef.current = true;

      try {
        // 서버의 confirm 또는 전용 api를 호출하거나 RPC로 안전하게 처리
        await fetch('/api/payments/fail', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ orderId, code, message }),
        });
      } catch (err) {
        console.error('Failed to mark order as failed:', err);
      }
    }

    markOrderFailed();
  }, [orderId, code, message]);

  return (
    <div className="min-h-screen bg-[#f4f4f6] flex flex-col items-center justify-center p-4 text-zinc-900">
      <div className="p-8 rounded-3xl bg-white border border-zinc-200/90 shadow-2xl flex flex-col items-center gap-5 text-center max-w-md w-full animate-in zoom-in-95 duration-200">
        
        {/* 실패 아이콘 */}
        <div className="w-16 h-16 rounded-3xl bg-rose-50 border border-rose-100 text-rose-600 flex items-center justify-center shadow-xs">
          <XCircle className="w-9 h-9" />
        </div>

        <div className="space-y-1">
          <h2 className="text-xl font-bold tracking-tight text-zinc-900">
            결제에 실패하였습니다
          </h2>
          <p className="text-xs text-zinc-500">
            결제 승인이 완료되지 않았습니다. 장바구니의 교과목은 유지됩니다.
          </p>
        </div>

        {/* 에러 상세 정보 카드 */}
        <div className="w-full p-4 rounded-2xl bg-zinc-50 border border-zinc-200 text-left space-y-2 text-xs">
          {orderId && (
            <div className="flex items-center justify-between pb-1.5 border-b border-zinc-200">
              <span className="text-zinc-500 font-medium">주문번호</span>
              <span className="font-mono text-zinc-800 font-semibold">{orderId}</span>
            </div>
          )}
          <div className="flex items-center justify-between">
            <span className="text-zinc-500 font-medium">에러 코드</span>
            <span className="font-mono text-rose-600 font-bold">{code}</span>
          </div>
          <div className="pt-1.5 border-t border-zinc-200/80">
            <span className="text-zinc-500 font-medium block mb-0.5">실패 사유</span>
            <p className="text-zinc-800 leading-relaxed font-medium bg-white p-2.5 rounded-xl border border-zinc-200">
              {message}
            </p>
          </div>
        </div>

        {/* [장바구니로 돌아가기] 버튼 배치 */}
        <div className="w-full space-y-2 pt-1">
          <button
            type="button"
            onClick={() => router.replace('/')}
            className="w-full py-3.5 px-4 rounded-2xl bg-zinc-900 hover:bg-black text-white text-xs font-semibold shadow-sm transition-colors flex items-center justify-center gap-2"
          >
            <ShoppingBag className="w-4 h-4" />
            <span>장바구니로 돌아가기</span>
          </button>

          <button
            type="button"
            onClick={() => router.back()}
            className="w-full py-2.5 px-4 rounded-xl border border-zinc-200 hover:border-zinc-300 text-zinc-600 hover:text-zinc-900 text-xs font-medium transition-colors"
          >
            다시 시도하기
          </button>
        </div>
      </div>
    </div>
  );
}

export default function PaymentFailPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#f4f4f6] flex items-center justify-center">
          <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
        </div>
      }
    >
      <FailContent />
    </Suspense>
  );
}
