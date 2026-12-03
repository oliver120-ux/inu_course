'use client';

import React, { useState } from 'react';
import { CartItem } from '@/contexts/CartContext';
import { useCart } from '@/contexts/CartContext';
import { createClient } from '@/lib/supabase/client';
import { X, CheckCircle2, AlertTriangle, Loader2, ArrowRight, BookOpen, Coins, Award } from 'lucide-react';

interface OrderModalProps {
  isOpen: boolean;
  onClose: () => void;
  cartItems: CartItem[];
  totalCredits: number;
  totalPrice: number;
  onOrderSuccess: () => void;
  onViewOrderHistory?: () => void;
}

interface OrderResult {
  order_id: string;
  order_no: string;
  total_count: number;
  total_credits: number;
  total_price: number;
}

export default function OrderModal({
  isOpen,
  onClose,
  cartItems,
  totalCredits,
  totalPrice,
  onOrderSuccess,
  onViewOrderHistory,
}: OrderModalProps) {
  const { refreshCart, showToast } = useCart();
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [orderResult, setOrderResult] = useState<OrderResult | null>(null);

  if (!isOpen) return null;

  const handleClose = () => {
    if (submitting) return;
    setOrderResult(null);
    onClose();
  };

  const handleConfirmOrder = async () => {
    if (submitting || cartItems.length === 0) return;

    try {
      setSubmitting(true);
      const supabase = createClient();
      const { data, error } = await supabase.rpc('create_order');

      if (error) {
        console.error('Failed to create order:', error);
        showToast(error.message || '주문 처리에 실패했습니다. 다시 시도해주세요.');
        return;
      }

      if (data) {
        setOrderResult(data as OrderResult);
        await refreshCart();
        onOrderSuccess();
      }
    } catch (err: any) {
      console.error('Error creating order:', err);
      showToast(err.message || '주문 처리 중 오류가 발생했습니다.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
      {/* 백드롭 */}
      <div className="absolute inset-0" onClick={handleClose} />

      {/* 모달 창 */}
      <div className="relative w-full max-w-lg bg-white rounded-3xl shadow-2xl border border-zinc-200/90 overflow-hidden z-10 animate-in zoom-in-95 duration-200 text-zinc-900 flex flex-col max-h-[90vh]">
        
        {/* 상단 닫기 버튼 */}
        <button
          type="button"
          onClick={handleClose}
          disabled={submitting}
          className="absolute top-4 right-4 z-20 p-2 rounded-full text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 disabled:opacity-50 transition-colors"
          aria-label="닫기"
        >
          <X className="w-5 h-5" />
        </button>

        {orderResult ? (
          /* ======================================================== */
          /* 1. 주문 완료 화면                                         */
          /* ======================================================== */
          <div className="p-8 text-center flex flex-col items-center">
            <div className="w-16 h-16 rounded-3xl bg-zinc-900 text-white flex items-center justify-center shadow-lg mb-5 animate-in zoom-in-50 duration-300">
              <CheckCircle2 className="w-9 h-9 text-emerald-400" />
            </div>

            <h3 className="text-xl font-bold tracking-tight text-zinc-900 mb-1">
              주문이 완료되었습니다
            </h3>
            <p className="text-xs text-zinc-500 mb-6">
              선택하신 교과목의 수강신청 주문이 정상적으로 등록되었습니다.
            </p>

            {/* 주문 번호 및 요약 카드 */}
            <div className="w-full p-4 rounded-2xl bg-zinc-50 border border-zinc-200 text-left space-y-2.5 mb-6 text-xs">
              <div className="flex items-center justify-between pb-2 border-b border-zinc-200">
                <span className="text-zinc-500 font-medium">주문번호</span>
                <span className="font-mono font-bold text-zinc-900 bg-zinc-200/70 px-2 py-0.5 rounded-md">
                  {orderResult.order_no}
                </span>
              </div>
              <div className="flex items-center justify-between text-zinc-600">
                <span className="text-zinc-500">총 신청과목</span>
                <span className="font-semibold text-zinc-900">{orderResult.total_count}개 과목</span>
              </div>
              <div className="flex items-center justify-between text-zinc-600">
                <span className="text-zinc-500">총 신청학점</span>
                <span className="font-bold text-blue-600">{orderResult.total_credits}학점</span>
              </div>
              <div className="flex items-center justify-between pt-1 border-t border-zinc-200 text-zinc-800">
                <span className="font-semibold">총 결제예정금액</span>
                <span className="font-extrabold text-zinc-950 text-sm">
                  {orderResult.total_price.toLocaleString()}원
                </span>
              </div>
            </div>

            {/* 버튼 2개: 주문내역 보기, 계속 둘러보기 */}
            <div className="w-full flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  handleClose();
                  if (onViewOrderHistory) {
                    onViewOrderHistory();
                  } else {
                    showToast(`주문번호 ${orderResult.order_no} 내역이 저장되었습니다.`);
                  }
                }}
                className="flex-1 py-3 px-4 rounded-2xl border border-zinc-300 hover:border-zinc-400 hover:bg-zinc-50 text-zinc-800 text-xs font-semibold shadow-xs transition-colors"
              >
                주문내역 보기
              </button>
              <button
                type="button"
                onClick={handleClose}
                className="flex-1 py-3 px-4 rounded-2xl bg-zinc-900 hover:bg-black text-white text-xs font-semibold shadow-sm transition-colors flex items-center justify-center gap-1.5"
              >
                <span>계속 둘러보기</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ) : (
          /* ======================================================== */
          /* 2. 주문 확인 화면                                         */
          /* ======================================================== */
          <>
            {/* 상단 헤더 */}
            <div className="p-6 pb-4 border-b border-zinc-100 bg-zinc-50/70">
              <h3 className="text-lg font-bold text-zinc-900 tracking-tight">
                수강신청 주문 확인
              </h3>
              <p className="text-xs text-zinc-500 mt-0.5">
                아래 과목 목록과 총 금액을 확인하시고 주문 확정을 진행해주세요.
              </p>
            </div>

            {/* 과목 목록 (스크롤 가능) */}
            <div className="flex-1 overflow-y-auto p-6 space-y-2.5 max-h-[340px]">
              {cartItems.map((item) => {
                const course = item.course;
                return (
                  <div
                    key={`order-confirm-${item.id}`}
                    className="p-3.5 rounded-2xl bg-zinc-50/80 border border-zinc-200/90 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-zinc-200 text-zinc-700">
                          {course.이수구분 || '교양'}
                        </span>
                        <h4 className="font-bold text-zinc-900 truncate" title={course.교과목명}>
                          {course.교과목명}
                        </h4>
                      </div>
                      <p className="text-[11px] text-zinc-500 truncate">
                        {course.담당교수 || '미배정'} 교수님 · {course['시간표(교시)'] || course['시간표(시간)'] || '시간 미지정'}
                      </p>
                    </div>

                    <div className="text-right flex-shrink-0 space-y-0.5">
                      <span className="inline-block text-[11px] font-semibold text-blue-600 bg-blue-50 px-2 py-0.5 rounded-md border border-blue-100">
                        {course.학점 || 0}학점
                      </span>
                      <div className="font-bold text-zinc-900 text-xs">
                        {course.수강가격 !== undefined && course.수강가격 !== null
                          ? `${course.수강가격.toLocaleString()}원`
                          : '0원'}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* 하단 요약 및 버튼 */}
            <div className="p-6 pt-4 border-t border-zinc-200 bg-zinc-50/90 space-y-4">
              <div className="p-3.5 rounded-2xl bg-white border border-zinc-200 space-y-2 text-xs">
                <div className="flex items-center justify-between text-zinc-600">
                  <span className="text-zinc-500">총 과목 수</span>
                  <span className="font-semibold text-zinc-900">{cartItems.length}개</span>
                </div>
                <div className="flex items-center justify-between text-zinc-600">
                  <span className="text-zinc-500">총 학점</span>
                  <span className="font-bold text-blue-600">{totalCredits}학점</span>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-zinc-100 text-zinc-800">
                  <span className="font-semibold">총 수강가격</span>
                  <span className="font-extrabold text-zinc-950 text-base">
                    {totalPrice.toLocaleString()}원
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleClose}
                  disabled={submitting}
                  className="flex-1 py-3 px-4 rounded-2xl border border-zinc-200 hover:border-zinc-300 text-zinc-600 hover:bg-zinc-100 text-xs font-semibold transition-colors disabled:opacity-50"
                >
                  취소
                </button>
                <button
                  type="button"
                  onClick={handleConfirmOrder}
                  disabled={submitting || cartItems.length === 0}
                  className="flex-2 py-3 px-4 rounded-2xl bg-zinc-900 hover:bg-black text-white text-xs font-semibold shadow-sm transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:pointer-events-none"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin text-white" />
                      <span>주문 처리 중...</span>
                    </>
                  ) : (
                    <span>주문 확정</span>
                  )}
                </button>
              </div>
            </div>
          </>
        )}

      </div>
    </div>
  );
}
