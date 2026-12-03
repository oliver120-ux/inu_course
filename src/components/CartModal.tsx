import React, { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Course } from '@/types/course';
import { CartItem } from '@/contexts/CartContext';
import { X, Trash2, ShoppingCart, AlertTriangle, ArrowRight, Award, Coins, Clock, Loader2 } from 'lucide-react';

interface CartModalProps {
  isOpen: boolean;
  onClose: () => void;
  cartItems: CartItem[];
  totalCredits: number;
  totalPrice: number;
  onRemoveItem: (courseId: number) => void;
  onClearCart: () => void;
  onDetailClick: (course: Course) => void;
  onOpenOrder?: () => void;
}

/**
 * 시간표 문자열에서 요일과 교시 슬롯을 파싱
 * 예: "[12-402:월(7)(8)(9)]" 또는 "수(2)(3)(4)"
 * 반환: ["월_7", "월_8", "월_9"]
 */
function parseScheduleSlots(rawSchedule?: string): string[] {
  if (!rawSchedule) return [];
  const trimmed = rawSchedule.trim();
  if (trimmed === '시간 미지정' || trimmed === '-' || !trimmed) return [];

  const slots: string[] = [];

  // 요일 매칭 (월~일)
  const daysMatch = trimmed.match(/[월화수목금토일]/g);
  // 교시 매칭 (괄호 안의 숫자/교시)
  const periodsMatch = trimmed.match(/\(([^)]+)\)/g);

  if (!daysMatch || !periodsMatch) return [];

  // 통상 한 강의에 여러 요일/교시가 복합될 수 있으므로 각 요일별로 결합
  for (const day of daysMatch) {
    for (const p of periodsMatch) {
      const periodNum = p.replace(/[()]/g, '').trim();
      if (periodNum) {
        slots.push(`${day}_${periodNum}`);
      }
    }
  }

  return slots;
}

export default function CartModal({
  isOpen,
  onClose,
  cartItems,
  totalCredits,
  totalPrice,
  onRemoveItem,
  onClearCart,
  onDetailClick,
  onOpenOrder,
}: CartModalProps) {
  // 시간 중복(Collision) 검사
  const conflictingCourseIds = useMemo(() => {
    const conflicted = new Set<number>();
    const slotMap = new Map<string, number[]>(); // slot -> courseIds

    for (const item of cartItems) {
      const course = item.course;
      if (!course) continue;
      const rawSchedule = course['시간표(교시)'] || course['시간표(시간)'];
      const slots = parseScheduleSlots(rawSchedule);

      for (const slot of slots) {
        const list = slotMap.get(slot) || [];
        list.push(course.순번);
        slotMap.set(slot, list);
      }
    }

    // 2개 이상의 과목이 동일한 슬롯을 점유하면 중복 처리
    for (const [, courseIds] of slotMap.entries()) {
      if (courseIds.length > 1) {
        for (const id of courseIds) {
          conflicted.add(id);
        }
      }
    }

    return conflicted;
  }, [cartItems]);

  const router = useRouter();
  const [isPreparing, setIsPreparing] = useState<boolean>(false);

  const handleClearWithConfirm = () => {
    if (window.confirm('장바구니에 담긴 모든 교과목을 비우시겠습니까?')) {
      onClearCart();
    }
  };

  const handlePaymentClick = async () => {
    if (cartItems.length === 0 || isPreparing) return;

    if (conflictingCourseIds.size > 0) {
      const proceed = window.confirm(
        '시간표가 겹치는 과목이 있습니다.\n시간 중복 과목이 포함되어 있어도 결제를 계속 진행하시겠습니까?'
      );
      if (!proceed) return;
    }

    try {
      setIsPreparing(true);
      const res = await fetch('/api/payments/prepare', {
        method: 'POST',
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        alert(errorData.error || '결제 준비 중 오류가 발생했습니다.');
        return;
      }

      const orderInfo = await res.json();
      // 결제 페이지(/checkout)로 주문 정보를 세션스토리지에 저장 후 이동
      sessionStorage.setItem('toss_order_info', JSON.stringify(orderInfo));
      onClose();
      router.push(`/checkout?orderId=${encodeURIComponent(orderInfo.orderId)}`);
    } catch (err: any) {
      console.error('Payment prepare error:', err);
      alert('결제 준비 중 문제가 발생했습니다: ' + (err.message || ''));
    } finally {
      setIsPreparing(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      {/* 1. 배경 어두운 백드롭 (클릭 시 닫기) */}
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-xs transition-opacity duration-300 animate-in fade-in"
        onClick={onClose}
      />

      <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
        {/* 2. 우측 슬라이드 드로어 (Sheet) 본체 */}
        <div className="w-screen max-w-md bg-white shadow-2xl border-l border-zinc-200 flex flex-col transform transition-transform duration-300 ease-in-out animate-in slide-in-from-right text-zinc-900">
          
          {/* 상단 헤더: '장바구니' 제목과 담긴 과목 수 */}
          <div className="p-5 border-b border-zinc-100 bg-zinc-50/80 flex items-center justify-between flex-shrink-0">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-zinc-900 text-white flex items-center justify-center shadow-xs">
                <ShoppingCart className="w-4 h-4" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-bold text-zinc-900 tracking-tight">
                    장바구니
                  </h2>
                  <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-blue-100 text-blue-700">
                    {cartItems.length}
                  </span>
                </div>
                <p className="text-[11px] text-zinc-400 mt-0.5">
                  수강신청 희망 과목 리스트
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-full text-zinc-400 hover:text-zinc-700 hover:bg-zinc-200/60 transition-colors"
              aria-label="장바구니 닫기"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* 시간 중복 경고 알림 바 */}
          {conflictingCourseIds.size > 0 && (
            <div className="px-5 py-2.5 bg-rose-50 border-b border-rose-100 flex items-center gap-2 text-rose-700 text-xs font-medium flex-shrink-0">
              <AlertTriangle className="w-4 h-4 flex-shrink-0 text-rose-600" />
              <span>시간표가 겹치는 과목이 있습니다. (시간 중복)</span>
            </div>
          )}

          {/* 중간 영역: 과목 목록 (스크롤 가능) */}
          <div className="flex-1 overflow-y-auto p-5 space-y-3">
            {cartItems.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center py-16 text-zinc-400 space-y-4">
                <div className="w-14 h-14 rounded-2xl bg-zinc-100 flex items-center justify-center text-zinc-400 shadow-inner">
                  <ShoppingCart className="w-7 h-7" />
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-zinc-800">
                    장바구니가 비어 있습니다.
                  </p>
                  <p className="text-xs text-zinc-400 max-w-[220px] leading-relaxed">
                    관심 있는 교과목의 &apos;장바구니 담기&apos; 버튼을 눌러 담아보세요.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-zinc-900 hover:bg-black text-white text-xs font-semibold shadow-xs transition-colors"
                >
                  <span>교과목 둘러보기</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              cartItems.map((item) => {
                const course = item.course;
                const isConflicted = conflictingCourseIds.has(course.순번);
                const rawSchedule = course['시간표(교시)'] || course['시간표(시간)'] || '시간 미지정';

                return (
                  <div
                    key={`cart-drawer-${item.id}`}
                    className={`relative p-3.5 rounded-2xl bg-white border transition-all ${
                      isConflicted
                        ? 'border-rose-300 ring-1 ring-rose-200 shadow-xs'
                        : 'border-zinc-200/90 hover:border-zinc-300 shadow-xs'
                    }`}
                  >
                    {/* 상단 배지 및 삭제(X) 버튼 */}
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-zinc-100 text-zinc-700 border border-zinc-200">
                          {course.이수구분 || '교양'}
                        </span>
                        {course.이수영역 && (
                          <span className="text-[10px] font-medium px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-100">
                            {course.이수영역}
                          </span>
                        )}
                        {/* 시간 중복 경고 뱃지 */}
                        {isConflicted && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md bg-rose-100 text-rose-700 border border-rose-200 animate-pulse">
                            <AlertTriangle className="w-3 h-3 text-rose-600" />
                            <span>시간 중복</span>
                          </span>
                        )}
                      </div>

                      {/* 개별 삭제(X) 버튼 */}
                      <button
                        type="button"
                        onClick={() => onRemoveItem(course.순번)}
                        className="p-1 rounded-lg text-zinc-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                        title="장바구니에서 삭제"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    {/* 교과목명 */}
                    <h3
                      onClick={() => onDetailClick(course)}
                      className="text-sm font-bold text-zinc-900 truncate hover:text-blue-600 cursor-pointer mb-2"
                      title={course.교과목명}
                    >
                      {course.교과목명}
                    </h3>

                    {/* 메타 정보 (담당교수, 시간표, 학점, 수강가격) */}
                    <div className="space-y-1 text-xs text-zinc-500 bg-zinc-50/70 p-2.5 rounded-xl border border-zinc-100">
                      <div className="flex items-center justify-between">
                        <span className="text-zinc-400">담당교수</span>
                        <span className="font-medium text-zinc-800">{course.담당교수 || '미배정'}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-zinc-400 flex items-center gap-1">
                          <Clock className="w-3 h-3 text-zinc-400" />
                          <span>시간표</span>
                        </span>
                        <span
                          className={`font-medium max-w-[170px] truncate text-right ${
                            isConflicted ? 'text-rose-600 font-semibold' : 'text-zinc-700'
                          }`}
                          title={rawSchedule}
                        >
                          {rawSchedule}
                        </span>
                      </div>
                      <div className="flex items-center justify-between pt-1 border-t border-zinc-200/60">
                        <span className="text-zinc-400 flex items-center gap-1">
                          <Award className="w-3 h-3 text-zinc-400" />
                          <span>학점</span>
                        </span>
                        <span className="font-semibold text-zinc-900">{course.학점 || 0}학점</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-zinc-400 flex items-center gap-1">
                          <Coins className="w-3 h-3 text-zinc-400" />
                          <span>수강가격</span>
                        </span>
                        <span className="font-semibold text-zinc-900">
                          {course.수강가격 !== undefined && course.수강가격 !== null
                            ? `${course.수강가격.toLocaleString()}원`
                            : '0원'}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* 하단 요약 및 액션 버튼 영역 */}
          {cartItems.length > 0 && (
            <div className="p-5 border-t border-zinc-200 bg-zinc-50/90 flex-shrink-0 space-y-3.5">
              {/* 요약 메트릭 */}
              <div className="p-3.5 rounded-2xl bg-white border border-zinc-200/90 shadow-2xs space-y-2 text-xs">
                <div className="flex items-center justify-between text-zinc-600">
                  <span className="text-zinc-400">총 과목 수</span>
                  <span className="font-semibold text-zinc-900">{cartItems.length}개 과목</span>
                </div>
                <div className="flex items-center justify-between text-zinc-600">
                  <span className="text-zinc-400">총 학점</span>
                  <span className="font-bold text-blue-600 text-sm">{totalCredits}학점</span>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-zinc-100 text-zinc-700">
                  <span className="font-semibold">총 수강가격</span>
                  <span className="font-extrabold text-zinc-950 text-base">
                    {totalPrice.toLocaleString()}원
                  </span>
                </div>
              </div>

              {/* 주문하기 버튼 영역 (하단 요약 바로 아래) */}
              <div className="space-y-2">
                {/* 시간 중복 과목이 있을 때 버튼 위 경고 문구 표시 */}
                {conflictingCourseIds.size > 0 && (
                  <div className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
                    <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0 text-rose-600" />
                    <span>시간 중복 과목이 포함되어 있습니다. 확인 후 진행해주세요.</span>
                  </div>
                )}

                <button
                  type="button"
                  onClick={handlePaymentClick}
                  disabled={cartItems.length === 0 || isPreparing}
                  className="w-full py-3.5 px-4 rounded-2xl bg-zinc-900 hover:bg-black text-white text-sm font-bold shadow-md transition-all flex items-center justify-center gap-2 group disabled:opacity-50 disabled:pointer-events-none"
                >
                  {isPreparing ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin text-white" />
                      <span>결제 준비 중...</span>
                    </>
                  ) : (
                    <>
                      <span>결제하기</span>
                      <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                    </>
                  )}
                </button>
              </div>

              {/* 하단 버튼 2개 (전체 비우기, 닫기) */}
              <div className="flex items-center gap-2 pt-1 border-t border-zinc-200/80">
                <button
                  type="button"
                  onClick={handleClearWithConfirm}
                  className="flex-1 py-2.5 px-3 rounded-xl border border-zinc-200 hover:border-rose-300 text-zinc-600 hover:text-rose-600 hover:bg-rose-50 text-xs font-semibold transition-all flex items-center justify-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>전체 비우기</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 py-2.5 px-3 rounded-xl border border-zinc-200 hover:border-zinc-300 text-zinc-700 hover:bg-zinc-100 text-xs font-semibold transition-colors"
                >
                  닫기
                </button>
              </div>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}

