'use client';

import React, { useEffect, useState, useRef, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { loadTossPayments } from '@tosspayments/tosspayments-sdk';
import { useAuth } from '@/contexts/AuthContext';
import { useCart } from '@/contexts/CartContext';
import { createClient } from '@/lib/supabase/client';
import {
  CreditCard,
  ShieldCheck,
  ArrowLeft,
  Loader2,
  Lock,
  Award,
  Coins,
  BookOpen,
  Calendar,
  AlertCircle,
  Clock,
  User,
} from 'lucide-react';

interface OrderItemSnapshot {
  id?: string;
  course_id: number;
  교과목명: string;
  담당교수: string | null;
  시간표: string | null;
  이수구분: string | null;
  학점: number;
  수강가격: number;
}

interface OrderDetail {
  id: string;
  order_number: string;
  order_name: string;
  total_count: number;
  total_credits: number;
  total_price: number;
  status: string;
  order_items?: OrderItemSnapshot[];
}

function CheckoutContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const orderIdFromUrl = searchParams.get('orderId');

  const { user, loading: authLoading } = useAuth();
  const { cartItems } = useCart();

  const [orderDetail, setOrderDetail] = useState<OrderDetail | null>(null);
  const [loadingOrder, setLoadingOrder] = useState<boolean>(true);
  const [widgetReady, setWidgetReady] = useState<boolean>(false);
  const [isPaying, setIsPaying] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const paymentRef = useRef<any>(null);
  const widgetsRef = useRef<any>(null);
  const widgetRenderedRef = useRef<boolean>(false);
  const isStandardMode = useRef<boolean>(false);

  // 1. 비로그인 접근 시 메인으로 리다이렉트
  useEffect(() => {
    if (!authLoading && !user) {
      router.replace('/');
    }
  }, [user, authLoading, router]);

  // 2. 주문 정보 로드 (orders & order_items)
  useEffect(() => {
    async function loadOrder() {
      if (!user) return;

      try {
        setLoadingOrder(true);
        const supabase = createClient();

        let query = supabase
          .from('orders')
          .select(`
            id,
            order_number,
            order_name,
            total_count,
            total_credits,
            total_price,
            status,
            order_items (*)
          `)
          .eq('user_id', user.id);

        if (orderIdFromUrl) {
          query = query.eq('order_number', orderIdFromUrl);
        } else {
          // 최신 pending 주문 가져오기
          query = query.eq('status', 'pending').order('created_at', { ascending: false }).limit(1);
        }

        const { data, error } = await query.maybeSingle();

        if (error || !data) {
          // 세션 스토리지 확인
          const cached = sessionStorage.getItem('toss_order_info');
          if (cached) {
            const parsed = JSON.parse(cached);
            setOrderDetail({
              id: parsed.orderId,
              order_number: parsed.orderId,
              order_name: parsed.orderName,
              total_count: cartItems.length,
              total_credits: cartItems.reduce((acc, c) => acc + (Number(c.course?.학점) || 0), 0),
              total_price: parsed.amount,
              status: 'pending',
              order_items: cartItems.map((c) => ({
                course_id: c.course_id,
                교과목명: c.course?.교과목명 || '교과목',
                담당교수: c.course?.담당교수 || '미배정',
                시간표: c.course?.['시간표(교시)'] || c.course?.['시간표(시간)'] || '시간 미지정',
                이수구분: c.course?.이수구분 || '교양',
                학점: Number(c.course?.학점) || 0,
                수강가격: Number(c.course?.수강가격) || 0,
              })),
            });
          } else {
            setErrorMessage('주문 정보를 찾을 수 없습니다.');
          }
        } else {
          setOrderDetail(data as unknown as OrderDetail);
        }
      } catch (err: any) {
        console.error('Error fetching order detail:', err);
        setErrorMessage(err.message || '주문 정보 조회 실패');
      } finally {
        setLoadingOrder(false);
      }
    }

    if (user) {
      loadOrder();
    }
  }, [user, orderIdFromUrl, cartItems]);

  // 3. 토스페이먼츠 초기화 (API 개별연동 키 test_ck_ 및 위젯 키 test_gck_ 모두 호환)
  useEffect(() => {
    if (!user || !orderDetail) return;

    let isMounted = true;
    const currentUserId = user.id;
    const currentPrice = orderDetail.total_price;

    const clientKey =
      process.env.NEXT_PUBLIC_TOSS_CLIENT_KEY || 'test_ck_c19AUc0xPhBrMjhc4pw1YDIAJeES64FIbI';

    async function initToss() {
      // 1) API 개별 연동 키(test_ck_ / live_ck_)인 경우: tossPayments.payment(...) 초기화
      if (clientKey.startsWith('test_ck_') || clientKey.startsWith('live_ck_')) {
        isStandardMode.current = true;
        try {
          const tossPayments = await loadTossPayments(clientKey);
          if (!isMounted) return;

          const payment = tossPayments.payment({
            customerKey: currentUserId,
          });
          paymentRef.current = payment;
          setWidgetReady(true);
        } catch (err: any) {
          if (!isMounted) return;
          console.error('Failed to init Toss payment:', err);
          setErrorMessage('결제 시스템을 불러오는데 실패했습니다: ' + (err.message || ''));
        }
        return;
      }

      // 2) 위젯 연동 키(test_gck_ / live_gck_)인 경우: tossPayments.widgets(...) 초기화
      isStandardMode.current = false;
      if (widgetsRef.current) {
        try {
          await widgetsRef.current.setAmount({
            currency: 'KRW',
            value: currentPrice,
          });
        } catch (e) {
          console.warn('Failed to update amount on existing widgets:', e);
        }
        return;
      }

      if (widgetRenderedRef.current) return;
      widgetRenderedRef.current = true;

      try {
        setWidgetReady(false);

        const methodElem = document.getElementById('payment-method');
        const agreeElem = document.getElementById('agreement');
        if (methodElem) methodElem.innerHTML = '';
        if (agreeElem) agreeElem.innerHTML = '';

        const tossPayments = await loadTossPayments(clientKey);
        if (!isMounted) return;

        const widgets = tossPayments.widgets({
          customerKey: currentUserId,
        });

        if (!isMounted) return;
        widgetsRef.current = widgets;

        await widgets.setAmount({
          currency: 'KRW',
          value: currentPrice,
        });

        if (!isMounted) return;

        await Promise.all([
          widgets.renderPaymentMethods({
            selector: '#payment-method',
            variantKey: 'DEFAULT',
          }),
          widgets.renderAgreement({
            selector: '#agreement',
            variantKey: 'AGREEMENT',
          }),
        ]);

        if (isMounted) {
          setWidgetReady(true);
        }
      } catch (err: any) {
        if (!isMounted) return;
        console.error('Failed to load Toss widgets:', err);
        widgetRenderedRef.current = false;
        widgetsRef.current = null;
        setErrorMessage('결제창을 불러오는데 실패했습니다: ' + (err.message || ''));
      }
    }

    initToss();

    return () => {
      isMounted = false;
    };
  }, [user, orderDetail]);

  // 4. 결제 요청
  const handlePayment = async () => {
    if (!orderDetail || !user || isPaying) return;

    try {
      setIsPaying(true);

      const customerEmail = user.email || '';
      const customerName =
        user.user_metadata?.full_name ||
        user.user_metadata?.name ||
        customerEmail.split('@')[0] ||
        '구매자';

      const origin = window.location.origin;

      // API 개별 연동 키 모드인 경우
      if (isStandardMode.current && paymentRef.current) {
        await paymentRef.current.requestPayment({
          method: 'CARD',
          amount: {
            currency: 'KRW',
            value: orderDetail.total_price,
          },
          orderId: orderDetail.order_number,
          orderName: orderDetail.order_name || '인천대학교 교과목 수강신청',
          customerEmail,
          customerName,
          successUrl: `${origin}/payments/success`,
          failUrl: `${origin}/payments/fail`,
        });
        return;
      }

      // 위젯 모드인 경우
      if (widgetsRef.current) {
        await widgetsRef.current.requestPayment({
          orderId: orderDetail.order_number,
          orderName: orderDetail.order_name || '인천대학교 교과목 수강신청',
          customerEmail,
          customerName,
          successUrl: `${origin}/payments/success`,
          failUrl: `${origin}/payments/fail`,
        });
      }
    } catch (err: any) {
      console.error('Payment request cancelled or failed:', err);
      if (err.code !== 'USER_CANCEL') {
        alert(err.message || '결제 진행 중 오류가 발생했습니다.');
      }
      setIsPaying(false);
    }
  };

  if (authLoading || (loadingOrder && !orderDetail)) {
    return (
      <div className="min-h-screen bg-[#f4f4f6] flex flex-col items-center justify-center p-4">
        <div className="p-8 rounded-3xl bg-white border border-zinc-200 shadow-xl flex flex-col items-center gap-4 text-center max-w-sm">
          <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
          <div className="space-y-1">
            <h3 className="text-sm font-bold text-zinc-900">결제 정보 준비 중</h3>
            <p className="text-xs text-zinc-400">
              안전한 결제를 위해 주문 및 결제 위젯을 설정하고 있습니다...
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (errorMessage && !orderDetail) {
    return (
      <div className="min-h-screen bg-[#f4f4f6] flex flex-col items-center justify-center p-4">
        <div className="p-8 rounded-3xl bg-white border border-zinc-200 shadow-xl flex flex-col items-center gap-4 text-center max-w-sm">
          <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center">
            <AlertCircle className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h3 className="text-sm font-bold text-zinc-900">결제 준비 오류</h3>
            <p className="text-xs text-rose-600">{errorMessage}</p>
          </div>
          <button
            type="button"
            onClick={() => router.replace('/')}
            className="mt-2 px-4 py-2 rounded-xl bg-zinc-900 text-white text-xs font-semibold"
          >
            홈으로 돌아가기
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f4f4f6] text-zinc-900 font-sans pb-16">
      {/* 상단 네비게이션 헤더 */}
      <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-zinc-200 px-6 py-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 p-2 rounded-xl text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 transition-colors text-xs font-semibold"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>돌아가기</span>
            </Link>
            <div className="h-4 w-px bg-zinc-200" />
            <h1 className="text-base font-bold text-zinc-900 flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-zinc-800" />
              <span>수강신청 결제</span>
            </h1>
          </div>

          <div className="flex items-center gap-2 text-xs text-zinc-500">
            <Lock className="w-3.5 h-3.5 text-emerald-600" />
            <span>토스페이먼츠 보안 암호화 결제</span>
          </div>
        </div>
      </header>

      {/* 메인 결제 영역 */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
          
          {/* ======================================================== */}
          {/* 왼쪽 (2/3): 토스 결제수단 위젯 & 약관 위젯               */}
          {/* ======================================================== */}
          <div className="lg:col-span-2 space-y-6">
            {/* 결제수단 선택 카드 */}
            <div className="rounded-3xl bg-white border border-zinc-200/90 shadow-2xs p-6 sm:p-7">
              <div className="flex items-center justify-between pb-4 border-b border-zinc-100 mb-4">
                <h2 className="text-base font-bold text-zinc-900 flex items-center gap-2">
                  <span>결제수단 선택</span>
                </h2>
                <span className="text-xs text-zinc-400">
                  원하시는 결제 방식을 선택해주세요
                </span>
              </div>

              {/* 위젯 로딩 스켈레톤 */}
              {!widgetReady && (
                <div className="py-12 flex flex-col items-center justify-center text-center space-y-3">
                  <Loader2 className="w-7 h-7 text-zinc-400 animate-spin" />
                  <p className="text-xs text-zinc-400 font-medium">
                    결제수단을 불러오고 있습니다...
                  </p>
                </div>
              )}

              {/* test_ck_ (표준 결제창 모드)일 때의 결제수단 카드 UI */}
              {isStandardMode.current ? (
                <div className="space-y-3 py-2">
                  <div className="p-4 rounded-2xl border-2 border-zinc-900 bg-zinc-50 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-zinc-900 flex items-center justify-center text-white">
                        <CreditCard className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-zinc-900">신용·체크카드 / 간편결제</span>
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-blue-100 text-blue-700">기본</span>
                        </div>
                        <p className="text-xs text-zinc-500 mt-0.5">
                          국내/해외 모든 카드 및 토스페이, 카카오페이, 네이버페이, 삼성페이 지원
                        </p>
                      </div>
                    </div>
                    <div className="w-5 h-5 rounded-full border-2 border-zinc-900 flex items-center justify-center">
                      <div className="w-2.5 h-2.5 rounded-full bg-zinc-900" />
                    </div>
                  </div>
                </div>
              ) : (
                /* 위젯 모드일 때 렌더링 컨테이너 */
                <div id="payment-method" className="w-full" />
              )}
            </div>

            {/* 약관 동의 카드 (위젯 모드인 경우 렌더링) */}
            {!isStandardMode.current && (
              <div className="rounded-3xl bg-white border border-zinc-200/90 shadow-2xs p-6 sm:p-7">
                <div className="flex items-center justify-between pb-4 border-b border-zinc-100 mb-2">
                  <h2 className="text-base font-bold text-zinc-900 flex items-center gap-2">
                    <span>약관 동의</span>
                  </h2>
                </div>

                {/* 약관 동의 렌더링 컨테이너 */}
                <div id="agreement" className="w-full" />
              </div>
            )}

            {/* 안전결제 안내 */}
            <div className="flex items-center gap-2 px-4 py-3 rounded-2xl bg-zinc-200/50 text-zinc-600 text-xs">
              <ShieldCheck className="w-4 h-4 text-zinc-500 flex-shrink-0" />
              <span>
                인천대학교 수강신청 시스템은 토스페이먼츠의 에스크로 안전 결제 솔루션을 적용하고 있습니다.
              </span>
            </div>
          </div>

          {/* ======================================================== */}
          {/* 오른쪽 (1/3, sticky): 주문 요약 및 결제하기 버튼           */}
          {/* ======================================================== */}
          <div className="lg:col-span-1 lg:sticky lg:top-24 space-y-4">
            <div className="rounded-3xl bg-white border border-zinc-200/90 shadow-sm p-6 space-y-5 text-zinc-900">
              
              {/* 상단 주문번호 및 건명 */}
              <div className="pb-4 border-b border-zinc-100 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-zinc-400 font-medium">주문번호</span>
                  <span className="font-mono text-xs font-bold text-zinc-900 bg-zinc-100 px-2 py-0.5 rounded-md">
                    {orderDetail?.order_number}
                  </span>
                </div>
                <div>
                  <h3 className="text-sm font-bold text-zinc-900 line-clamp-1" title={orderDetail?.order_name}>
                    {orderDetail?.order_name}
                  </h3>
                </div>
              </div>

              {/* 교과목 목록 스냅샷 */}
              <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
                <span className="text-xs font-bold text-zinc-500">
                  신청 교과목 ({orderDetail?.order_items?.length || orderDetail?.total_count || 0})
                </span>

                <div className="space-y-2">
                  {orderDetail?.order_items?.map((item, idx) => (
                    <div
                      key={`item-${idx}`}
                      className="p-3 rounded-2xl bg-zinc-50/80 border border-zinc-200/70 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-zinc-200/80 text-zinc-700 flex-shrink-0">
                            {item.이수구분 || '교양'}
                          </span>
                          <span className="font-bold text-zinc-900 truncate" title={item.교과목명}>
                            {item.교과목명}
                          </span>
                        </div>
                        <span className="font-semibold text-blue-600 flex-shrink-0">
                          {item.학점}학점
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-zinc-400">
                        <span>{item.담당교수 || '미배정'} 교수님</span>
                        <span className="font-semibold text-zinc-800">
                          {Number(item.수강가격).toLocaleString()}원
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* 금액 및 학점 합계 */}
              <div className="pt-3 border-t border-zinc-100 space-y-2 text-xs">
                <div className="flex items-center justify-between text-zinc-600">
                  <span className="text-zinc-400">총 신청학점</span>
                  <span className="font-bold text-blue-600">{orderDetail?.total_credits || 0}학점</span>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-zinc-100 text-zinc-900">
                  <span className="font-bold text-sm">최종 결제금액</span>
                  <span className="font-extrabold text-xl text-zinc-950">
                    {orderDetail?.total_price?.toLocaleString() || 0}원
                  </span>
                </div>
              </div>

              {/* 결제하기 버튼 */}
              <button
                type="button"
                onClick={handlePayment}
                disabled={!widgetReady || isPaying}
                className="w-full py-4 px-4 rounded-2xl bg-zinc-900 hover:bg-black text-white text-sm font-bold shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2 group disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {isPaying ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-white" />
                    <span>결제 처리 중...</span>
                  </>
                ) : !widgetReady ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-zinc-400" />
                    <span>결제창 준비 중...</span>
                  </>
                ) : (
                  <>
                    <span>{orderDetail?.total_price?.toLocaleString()}원 결제하기</span>
                  </>
                )}
              </button>
            </div>
          </div>

        </div>
      </main>
    </div>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#f4f4f6] flex items-center justify-center">
          <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
        </div>
      }
    >
      <CheckoutContent />
    </Suspense>
  );
}
