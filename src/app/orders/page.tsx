'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import CourseSidebar from '@/components/CourseSidebar';
import CourseDetailModal from '@/components/CourseDetailModal';
import LoginModal from '@/components/LoginModal';
import CartModal from '@/components/CartModal';
import { useAuth } from '@/contexts/AuthContext';
import { useCart } from '@/contexts/CartContext';
import { createClient } from '@/lib/supabase/client';
import { Course } from '@/types/course';
import {
  ClipboardList,
  ShoppingCart,
  LogIn,
  LogOut,
  User as UserIcon,
  Calendar,
  Clock,
  Award,
  Coins,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Loader2,
  RefreshCw,
  ShoppingBag,
  CreditCard,
} from 'lucide-react';

interface OrderItem {
  id: string;
  order_id: string;
  course_id: number | null;
  교과목명: string;
  담당교수: string | null;
  시간표: string | null;
  이수구분: string | null;
  이수영역: string | null;
  학점: number | null;
  수강가격: number | null;
}

interface Order {
  id: string;
  order_number: string;
  order_no?: string;
  order_name?: string;
  user_id: string;
  total_count: number;
  total_credits: number;
  total_price: number;
  status: 'pending' | 'completed' | 'cancelled' | 'failed';
  payment_method?: string | null;
  payment_key?: string | null;
  approved_at?: string | null;
  created_at: string;
  cancelled_at: string | null;
  order_items?: OrderItem[];
}

export default function OrdersPage() {
  const router = useRouter();
  const { user, signOut, loading: authLoading } = useAuth();
  const { cartItems, cartCount, totalCredits: cartTotalCredits, totalPrice: cartTotalPrice, removeFromCart, clearCart, showToast } = useCart();

  // 모달 상태
  const [isLoginModalOpen, setIsLoginModalOpen] = useState<boolean>(false);
  const [isCartOpen, setIsCartOpen] = useState<boolean>(false);

  // 교과목 상세 모달 상태
  const [selectedCourseForDetail, setSelectedCourseForDetail] = useState<Course | null>(null);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState<boolean>(false);

  // 사이드바 선택 상태 (사이드바 선택 시 메인 검색 목록으로 이동)
  const [selectedCategory, setSelectedCategory] = useState<string>('심화교양');
  const [selectedArea, setSelectedArea] = useState<string>('전체보기');

  // 주문 데이터 상태
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [cancellingOrderId, setCancellingOrderId] = useState<string | null>(null);

  // 수강 취소 확인 모달 상태
  const [cancelModalOrder, setCancelModalOrder] = useState<Order | null>(null);

  // 필터 탭: 'all' | 'completed' | 'cancelled'
  const [statusFilter, setStatusFilter] = useState<'all' | 'completed' | 'cancelled'>('all');

  // 카드 펼침 상태 (orderId -> boolean)
  const [expandedOrders, setExpandedOrders] = useState<Record<string, boolean>>({});

  // 페이지네이션 (10개씩)
  const [currentPage, setCurrentPage] = useState<number>(1);
  const PAGE_SIZE = 10;

  const supabase = createClient();

  // 주문 목록 로드 함수
  const fetchOrders = useCallback(async () => {
    if (!user) {
      setOrders([]);
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('orders')
        .select(`
          id,
          order_number,
          order_no,
          order_name,
          user_id,
          total_count,
          total_credits,
          total_price,
          status,
          payment_method,
          payment_key,
          approved_at,
          created_at,
          cancelled_at,
          order_items (*)
        `)
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

      if (error) {
        console.error('Failed to fetch orders:', error);
      } else if (data) {
        setOrders(data as Order[]);
      }
    } catch (err) {
      console.error('Error fetching orders:', err);
    } finally {
      setLoading(false);
    }
  }, [user, supabase]);

  useEffect(() => {
    if (!authLoading) {
      if (!user) {
        setIsLoginModalOpen(true);
      } else {
        fetchOrders();
      }
    }
  }, [user, authLoading, fetchOrders]);

  // 카드 펼치기/접기 토글
  const toggleExpand = (orderId: string) => {
    setExpandedOrders((prev) => ({
      ...prev,
      [orderId]: !prev[orderId],
    }));
  };

  // 교과목 클릭 시 상세 모달 오픈 (courses에서 원본 데이터 조회 또는 스냅샷 데이터 전달)
  const handleOpenCourseDetail = async (item: OrderItem) => {
    if (item.course_id) {
      try {
        const { data: courseData } = await supabase
          .from('courses')
          .select('*')
          .eq('순번', item.course_id)
          .maybeSingle();

        if (courseData) {
          setSelectedCourseForDetail(courseData as Course);
          setIsDetailModalOpen(true);
          return;
        }
      } catch (err) {
        console.error('Error loading full course detail:', err);
      }
    }

    // fallback: order_items 스냅샷으로 Course 객체 구성
    const fallbackCourse: Course = {
      순번: item.course_id || 0,
      교과목명: item.교과목명,
      담당교수: item.담당교수 || '미배정',
      학점: item.학점 || 0,
      수강가격: item.수강가격 || 0,
      이수구분: item.이수구분 || '교양',
      이수영역: item.이수영역 || undefined,
      '시간표(교시)': item.시간표 || undefined,
      '시간표(시간)': item.시간표 || undefined,
    };
    setSelectedCourseForDetail(fallbackCourse);
    setIsDetailModalOpen(true);
  };

  // [수강 취소] 버튼 클릭 시 확인 모달 띄우기
  const handleOpenCancelModal = (order: Order) => {
    setCancelModalOrder(order);
  };

  // 수강 취소 실행 핸들러 (확인 모달에서 호출)
  const handleConfirmCancel = async () => {
    if (!cancelModalOrder || cancellingOrderId) return;

    const orderIdToCancel = cancelModalOrder.id;
    const orderNumberToCancel = cancelModalOrder.order_number || cancelModalOrder.order_no || '';

    try {
      setCancellingOrderId(orderIdToCancel);

      const res = await fetch('/api/payments/cancel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId: orderIdToCancel,
          cancelReason: '사용자 수강신청 취소',
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        alert(data.message || '수강 취소에 실패했습니다.');
        return;
      }

      // 모달 닫기
      setCancelModalOrder(null);

      // 토스트 메시지 표시
      showToast('수강 신청이 취소되었습니다');

      // 주문 목록 새로고침
      await fetchOrders();
    } catch (err: any) {
      console.error('Cancel order error:', err);
      alert(err.message || '수강 취소 처리 중 오류가 발생했습니다.');
    } finally {
      setCancellingOrderId(null);
    }
  };

  // 사이드바 카테고리 클릭 시 메인 페이지로 이동
  const handleSelectCategory = () => {
    router.push('/');
  };

  // 'pending'과 'failed' 주문은 기본 목록에서 숨김 처리
  // (유효한 주문 목록: completed 또는 cancelled)
  const validOrders = useMemo(() => {
    return orders.filter((o) => o.status === 'completed' || o.status === 'cancelled');
  }, [orders]);

  // 상단 요약 카드 3개: 누적 주문 수 / 수강 확정 학점(취소 제외) / 완료된 주문·취소 건수
  const summaryMetrics = useMemo(() => {
    const totalOrdersCount = validOrders.length;
    // 취소 제외 확정 학점 합계 (completed 상태만)
    const confirmedCredits = validOrders
      .filter((o) => o.status === 'completed')
      .reduce((sum, o) => sum + (Number(o.total_credits) || 0), 0);
    const completedOrdersCount = validOrders.filter((o) => o.status === 'completed').length;
    const cancelledOrdersCount = validOrders.filter((o) => o.status === 'cancelled').length;

    return {
      totalOrdersCount,
      confirmedCredits,
      completedOrdersCount,
      cancelledOrdersCount,
    };
  }, [validOrders]);

  // 필터링된 주문 목록: 전체 / 주문완료 / 취소됨
  const filteredOrders = useMemo(() => {
    if (statusFilter === 'all') return validOrders;
    return validOrders.filter((o) => o.status === statusFilter);
  }, [validOrders, statusFilter]);

  // 페이지네이션 계산 (10개 초과 시)
  const totalPages = Math.ceil(filteredOrders.length / PAGE_SIZE) || 1;
  const paginatedOrders = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return filteredOrders.slice(start, start + PAGE_SIZE);
  }, [filteredOrders, currentPage]);

  const handlePageChange = (page: number) => {
    if (page < 1 || page > totalPages || page === currentPage) return;
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // 날짜 포맷 (YYYY.MM.DD HH:mm)
  const formatDateTime = (dateStr?: string | null) => {
    if (!dateStr) return '-';
    try {
      const d = new Date(dateStr);
      const yyyy = d.getFullYear();
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      const dd = String(d.getDate()).padStart(2, '0');
      const hh = String(d.getHours()).padStart(2, '0');
      const min = String(d.getMinutes()).padStart(2, '0');
      return `${yyyy}.${mm}.${dd} ${hh}:${min}`;
    } catch {
      return dateStr;
    }
  };

  // 상태 배지 렌더러
  const renderStatusBadge = (status: Order['status']) => {
    switch (status) {
      case 'completed':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
            <span>주문완료</span>
          </span>
        );
      case 'cancelled':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-zinc-200 text-zinc-600 border border-zinc-300">
            <XCircle className="w-3 h-3 text-zinc-500" />
            <span>취소됨</span>
          </span>
        );
      case 'pending':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
            <Clock className="w-3 h-3 text-amber-600" />
            <span>결제대기</span>
          </span>
        );
      case 'failed':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200">
            <AlertCircle className="w-3 h-3 text-rose-600" />
            <span>결제실패</span>
          </span>
        );
      default:
        return null;
    }
  };

  return (
    <div className="flex min-h-screen bg-[#f4f4f6] text-zinc-900 font-sans">
      {/* 1. 좌측 사이드바 메뉴 (메인과 동일) */}
      <CourseSidebar
        selectedCategory={selectedCategory}
        selectedArea={selectedArea}
        onSelectCategory={handleSelectCategory}
      />

      {/* 2. 우측 메인 컨텐츠 영역 */}
      <main className="flex-1 flex flex-col p-6 lg:p-8 bg-[#f4f4f6] overflow-y-auto">
        {/* 상단 헤더 바 (메인 페이지와 동일한 구성) */}
        <div className="mb-6 max-w-7xl">
          <div className="flex items-center justify-between mb-3 px-1">
            <div>
              <h1 className="text-xl font-bold tracking-tight text-zinc-900 flex items-center gap-2">
                <ClipboardList className="w-5 h-5 text-zinc-900" />
                <span>수강신청 주문내역</span>
              </h1>
              <p className="text-xs text-zinc-500 mt-0.5">
                신청하신 교과목 주문 이력과 수강 확정 상태를 확인하고 관리하세요.
              </p>
            </div>

            <div className="flex items-center gap-2">
              {/* 새로고침 버튼 */}
              <button
                type="button"
                onClick={fetchOrders}
                disabled={loading}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-zinc-200 text-xs font-semibold text-zinc-700 hover:text-zinc-950 hover:bg-zinc-50 transition-colors shadow-sm disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                <span>새로고침</span>
              </button>

              {/* 메인 둘러보기 버튼 */}
              <button
                type="button"
                onClick={() => router.push('/')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-zinc-200 text-xs font-semibold text-zinc-700 hover:text-zinc-950 hover:bg-zinc-50 transition-colors shadow-sm"
              >
                <ShoppingBag className="w-3.5 h-3.5 text-zinc-600" />
                <span>교과목 둘러보기</span>
              </button>

              {/* 상단 '주문내역' 링크 (활성 상태) */}
              <button
                type="button"
                onClick={() => {}}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-900 text-white text-xs font-semibold shadow-sm"
              >
                <ClipboardList className="w-3.5 h-3.5 text-white" />
                <span>주문내역</span>
              </button>

              {/* 장바구니 링크 */}
              <button
                type="button"
                onClick={() => {
                  if (!user) {
                    setIsLoginModalOpen(true);
                  } else {
                    setIsCartOpen(true);
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-zinc-200 text-xs font-semibold text-zinc-700 hover:text-zinc-950 hover:bg-zinc-50 transition-colors shadow-sm"
              >
                <div className="relative">
                  <ShoppingCart className="w-3.5 h-3.5 text-zinc-600" />
                  {cartCount > 0 && (
                    <span className="absolute -top-1.5 -right-2 w-3.5 h-3.5 rounded-full bg-blue-600 text-[9px] font-bold text-white flex items-center justify-center leading-none">
                      {cartCount}
                    </span>
                  )}
                </div>
                <span>장바구니</span>
                {cartCount > 0 && (
                  <span className="text-[11px] font-bold text-blue-600 ml-0.5">
                    ({cartCount})
                  </span>
                )}
              </button>

              {/* 사용자 프로필 팝오버 */}
              {authLoading ? (
                <div className="w-8 h-8 rounded-full bg-zinc-200 animate-pulse" />
              ) : user ? (
                <div className="relative group">
                  <button
                    type="button"
                    className="flex items-center gap-2 p-1 pl-2 pr-3 rounded-full bg-white border border-zinc-200 hover:border-zinc-300 shadow-sm transition-all text-left"
                  >
                    <div className="relative w-7 h-7 rounded-full overflow-hidden bg-blue-100 flex items-center justify-center border border-zinc-200 text-blue-700 font-bold text-xs flex-shrink-0">
                      {user.user_metadata?.avatar_url || user.user_metadata?.picture ? (
                        <Image
                          src={user.user_metadata.avatar_url || user.user_metadata.picture}
                          alt="사용자 프로필"
                          fill
                          sizes="28px"
                          className="object-cover"
                          referrerPolicy="no-referrer"
                          unoptimized
                        />
                      ) : (
                        <UserIcon className="w-4 h-4 text-blue-600" />
                      )}
                    </div>
                    <span className="text-xs font-semibold text-zinc-800 max-w-[90px] truncate hidden sm:inline-block">
                      {user.user_metadata?.full_name ||
                        user.user_metadata?.name ||
                        user.email?.split('@')[0] ||
                        '사용자'}
                    </span>
                  </button>

                  <div className="absolute right-0 top-full pt-1.5 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-150 z-50">
                    <div className="w-56 p-3 rounded-2xl bg-white border border-zinc-200 shadow-xl text-zinc-900 space-y-2">
                      <div className="flex items-center gap-2.5 px-1 py-1 border-b border-zinc-100 pb-2">
                        <div className="relative w-8 h-8 rounded-full overflow-hidden bg-blue-50 border border-zinc-200 flex items-center justify-center text-xs font-bold text-blue-600 flex-shrink-0">
                          {user.user_metadata?.avatar_url || user.user_metadata?.picture ? (
                            <Image
                              src={user.user_metadata.avatar_url || user.user_metadata.picture}
                              alt="사용자 프로필"
                              fill
                              sizes="32px"
                              className="object-cover"
                              referrerPolicy="no-referrer"
                              unoptimized
                            />
                          ) : (
                            <UserIcon className="w-4 h-4 text-blue-600" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-bold text-zinc-900 truncate">
                            {user.user_metadata?.full_name || user.user_metadata?.name || '사용자'}
                          </p>
                          <p className="text-[11px] text-zinc-400 truncate">
                            {user.email}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => {}}
                        className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-zinc-950 bg-zinc-100 transition-colors"
                      >
                        <ClipboardList className="w-4 h-4 text-zinc-800" />
                        <span>주문내역</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => signOut()}
                        className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-rose-600 hover:text-rose-700 hover:bg-rose-50 transition-colors"
                      >
                        <LogOut className="w-4 h-4" />
                        <span>Sign out (로그아웃)</span>
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setIsLoginModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm hover:shadow transition-all"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>로그인</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* ======================================================== */}
        {/* 상단 요약 카드 3개                                        */}
        {/* 1. 누적 주문 수                                          */}
        {/* 2. 수강 확정 학점(취소 제외)                              */}
        {/* 3. 완료된 주문·취소 건수                                  */}
        {/* ======================================================== */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6 max-w-7xl">
          {/* 1. 누적 주문 수 */}
          <div className="p-5 rounded-3xl bg-white border border-zinc-200/90 shadow-2xs flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-zinc-900 text-white flex items-center justify-center flex-shrink-0 shadow-xs">
              <ClipboardList className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-medium text-zinc-400">누적 주문 수</p>
              <p className="text-2xl font-extrabold text-zinc-900 tracking-tight mt-0.5">
                {summaryMetrics.totalOrdersCount}
                <span className="text-sm font-medium text-zinc-400 ml-1">건</span>
              </p>
            </div>
          </div>

          {/* 2. 수강 확정 학점 (취소 제외) */}
          <div className="p-5 rounded-3xl bg-white border border-zinc-200/90 shadow-2xs flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-blue-600 text-white flex items-center justify-center flex-shrink-0 shadow-xs">
              <Award className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-medium text-zinc-400">수강 확정 학점 (취소 제외)</p>
              <p className="text-2xl font-extrabold text-blue-600 tracking-tight mt-0.5">
                {summaryMetrics.confirmedCredits}
                <span className="text-sm font-medium text-zinc-400 ml-1">학점</span>
              </p>
            </div>
          </div>

          {/* 3. 완료된 주문 · 취소 건수 */}
          <div className="p-5 rounded-3xl bg-white border border-zinc-200/90 shadow-2xs flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-emerald-600 text-white flex items-center justify-center flex-shrink-0 shadow-xs">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-medium text-zinc-400">완료된 주문 · 취소 건수</p>
              <p className="text-2xl font-extrabold text-zinc-900 tracking-tight mt-0.5">
                {summaryMetrics.completedOrdersCount}
                <span className="text-sm font-normal text-zinc-400 mx-1">건 /</span>
                <span className="text-lg font-bold text-zinc-400">{summaryMetrics.cancelledOrdersCount}건 취소</span>
              </p>
            </div>
          </div>
        </div>

        {/* ======================================================== */}
        {/* 탭: 전체 / 주문완료 / 취소됨 (각 탭 옆에 건수 표시)       */}
        {/* ======================================================== */}
        <div className="flex items-center justify-between mb-4 max-w-7xl">
          <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-white border border-zinc-200 shadow-2xs">
            <button
              type="button"
              onClick={() => {
                setStatusFilter('all');
                setCurrentPage(1);
              }}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                statusFilter === 'all'
                  ? 'bg-zinc-900 text-white shadow-xs'
                  : 'text-zinc-600 hover:text-zinc-950 hover:bg-zinc-100'
              }`}
            >
              전체 ({validOrders.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setStatusFilter('completed');
                setCurrentPage(1);
              }}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                statusFilter === 'completed'
                  ? 'bg-zinc-900 text-white shadow-xs'
                  : 'text-zinc-600 hover:text-zinc-950 hover:bg-zinc-100'
              }`}
            >
              주문완료 ({validOrders.filter((o) => o.status === 'completed').length})
            </button>
            <button
              type="button"
              onClick={() => {
                setStatusFilter('cancelled');
                setCurrentPage(1);
              }}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                statusFilter === 'cancelled'
                  ? 'bg-zinc-900 text-white shadow-xs'
                  : 'text-zinc-600 hover:text-zinc-950 hover:bg-zinc-100'
              }`}
            >
              취소됨 ({validOrders.filter((o) => o.status === 'cancelled').length})
            </button>
          </div>

          <span className="text-xs text-zinc-400">
            총 {filteredOrders.length}건
          </span>
        </div>

        {/* ======================================================== */}
        {/* 주문 목록 카드 영역                                       */}
        {/* ======================================================== */}
        <div className="max-w-7xl space-y-3.5 mb-8">
          {loading ? (
            <div className="space-y-3.5">
              {[...Array(3)].map((_, i) => (
                <div key={i} className="h-28 rounded-3xl bg-white border border-zinc-200 animate-pulse p-6" />
              ))}
            </div>
          ) : filteredOrders.length === 0 ? (
            <div className="py-20 rounded-3xl bg-white border border-zinc-200 text-center flex flex-col items-center justify-center p-6 space-y-4 shadow-2xs">
              <div className="w-16 h-16 rounded-3xl bg-zinc-100 text-zinc-400 flex items-center justify-center shadow-inner">
                <ClipboardList className="w-8 h-8" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-bold text-zinc-900">
                  아직 주문내역이 없습니다
                </h3>
                <p className="text-xs text-zinc-400 max-w-sm">
                  {statusFilter === 'all'
                    ? '관심 있는 교과목을 장바구니에 담고 수강신청 결제를 진행해보세요.'
                    : '해당 상태의 주문 내역이 존재하지 않습니다.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => router.push('/')}
                className="mt-2 inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-zinc-900 hover:bg-black text-white text-xs font-semibold shadow-sm transition-colors"
              >
                <span>교과목 둘러보기</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            paginatedOrders.map((order) => {
              const isCancelled = order.status === 'cancelled';
              const isExpanded = !!expandedOrders[order.id];
              const isCancelling = cancellingOrderId === order.id;
              const displayOrderNumber = order.order_number || order.order_no || '-';

              return (
                <div
                  key={order.id}
                  className={`rounded-3xl border transition-all overflow-hidden ${
                    isCancelled
                      ? 'bg-zinc-100/60 border-zinc-200/80 opacity-75'
                      : 'bg-white border-zinc-200/90 shadow-2xs hover:border-zinc-300'
                  }`}
                >
                  {/* 카드 헤더 (클릭 시 펼치기/접기) */}
                  <div
                    onClick={() => toggleExpand(order.id)}
                    className="p-5 sm:p-6 cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-4 select-none hover:bg-zinc-50/50 transition-colors"
                  >
                    <div className="space-y-1.5 min-w-0 flex-1">
                      <div className="flex items-center gap-2.5 flex-wrap">
                        {/* 상태 뱃지 */}
                        {renderStatusBadge(order.status)}

                        {/* 주문번호(order_number, 예: INU-20261119-0001) */}
                        <span className="font-mono text-sm font-bold text-zinc-900 tracking-tight">
                          {displayOrderNumber}
                        </span>

                        {/* 결제일시 */}
                        <span className="text-xs text-zinc-400 flex items-center gap-1">
                          <Clock className="w-3 h-3 text-zinc-400" />
                          <span>결제일시: {formatDateTime(order.approved_at || order.created_at)}</span>
                        </span>

                        {/* 취소일시 (취소된 경우) */}
                        {isCancelled && order.cancelled_at && (
                          <span className="text-xs text-zinc-400 flex items-center gap-1">
                            <span>· 취소일시: {formatDateTime(order.cancelled_at)}</span>
                          </span>
                        )}
                      </div>

                      {/* 요약 항목: 과목 수, 총 학점, 총 수강가격, 결제수단 */}
                      <div className="flex items-center gap-3 text-xs text-zinc-500 pt-0.5 flex-wrap">
                        <span>과목 수: <strong className="text-zinc-800">{order.total_count}개</strong></span>
                        <span>·</span>
                        <span>총 학점: <strong className={isCancelled ? 'text-zinc-700' : 'text-blue-600'}>{order.total_credits}학점</strong></span>
                        <span>·</span>
                        <span>총 수강가격: <strong className="text-zinc-900">{order.total_price.toLocaleString()}원</strong></span>
                        {order.payment_method && (
                          <>
                            <span>·</span>
                            <span className="inline-flex items-center gap-1 text-zinc-600 bg-zinc-100 px-2 py-0.5 rounded-md">
                              <CreditCard className="w-3 h-3 text-zinc-500" />
                              <span>{order.payment_method}</span>
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    {/* 우측 액션: 주문 취소 버튼 & 펼침 아이콘 */}
                    <div
                      className="flex items-center gap-2.5 self-end sm:self-center flex-shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {order.status === 'completed' && (
                        <button
                          type="button"
                          onClick={() => handleOpenCancelModal(order)}
                          disabled={isCancelling}
                          className="px-3.5 py-1.5 rounded-xl border border-rose-200 hover:border-rose-300 text-rose-600 hover:bg-rose-50 text-xs font-semibold shadow-2xs transition-colors flex items-center gap-1.5 disabled:opacity-50"
                        >
                          {isCancelling ? (
                            <>
                              <Loader2 className="w-3 h-3 animate-spin text-rose-600" />
                              <span>취소 처리 중...</span>
                            </>
                          ) : (
                            <span>수강 취소</span>
                          )}
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => toggleExpand(order.id)}
                        className="p-2 rounded-xl text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 transition-colors"
                        title={isExpanded ? '상세 접기' : '상세 펼치기'}
                      >
                        {isExpanded ? (
                          <ChevronUp className="w-4 h-4" />
                        ) : (
                          <ChevronDown className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* 펼쳐지는 order_items 목록 영역 */}
                  {isExpanded && (
                    <div className="border-t border-zinc-100 bg-zinc-50/70 p-5 sm:p-6 space-y-2.5">
                      <div className="flex items-center justify-between pb-1">
                        <span className="text-xs font-bold text-zinc-700">
                          신청 과목 목록 ({order.order_items?.length || 0})
                        </span>
                        <span className="text-[11px] text-zinc-400">
                          교과목명을 누르면 상세 정보를 확인하실 수 있습니다
                        </span>
                      </div>

                      <div className="space-y-2">
                        {order.order_items?.map((item) => (
                          <div
                            key={item.id}
                            className="p-3.5 rounded-2xl bg-white border border-zinc-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs shadow-2xs"
                          >
                            <div className="min-w-0 flex-1 space-y-1">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-zinc-100 text-zinc-700 border border-zinc-200">
                                  {item.이수구분 || '교양'}
                                </span>
                                {item.이수영역 && (
                                  <span className="text-[10px] font-medium px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-100">
                                    {item.이수영역}
                                  </span>
                                )}
                                {/* 교과목명을 누르면 상세 모달 팝업 */}
                                <h4
                                  onClick={() => handleOpenCourseDetail(item)}
                                  className="font-bold text-zinc-900 truncate hover:text-blue-600 hover:underline cursor-pointer transition-colors"
                                  title={`${item.교과목명} (상세보기)`}
                                >
                                  {item.교과목명}
                                </h4>
                              </div>
                              <p className="text-[11px] text-zinc-500 truncate">
                                담당교수: <span className="text-zinc-800 font-medium">{item.담당교수 || '미배정'}</span> · 시간표: <span className="text-zinc-700">{item.시간표 || '시간 미지정'}</span>
                              </p>
                            </div>

                            <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-center flex-shrink-0 gap-1 border-t sm:border-t-0 pt-2 sm:pt-0 border-zinc-100">
                              <span className="text-[11px] font-semibold text-blue-600 bg-blue-50 px-2 py-0.5 rounded-md border border-blue-100">
                                {item.학점 || 0}학점
                              </span>
                              <div className="font-bold text-zinc-900 text-xs">
                                {item.수강가격 !== undefined && item.수강가격 !== null
                                  ? `${item.수강가격.toLocaleString()}원`
                                  : '0원'}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* ======================================================== */}
        {/* 하단 페이지네이션 (10개 초과 시 배치)                     */}
        {/* ======================================================== */}
        {filteredOrders.length > PAGE_SIZE && (
          <div className="flex items-center justify-center gap-1.5 py-6 max-w-7xl">
            {/* 첫 페이지로 */}
            <button
              type="button"
              onClick={() => handlePageChange(1)}
              disabled={currentPage === 1}
              className="p-2 rounded-xl bg-white border border-zinc-200 text-zinc-600 hover:text-zinc-900 hover:bg-zinc-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors shadow-sm"
              aria-label="First page"
            >
              <ChevronsLeft className="w-4 h-4" />
            </button>

            {/* 이전 페이지 */}
            <button
              type="button"
              onClick={() => handlePageChange(currentPage - 1)}
              disabled={currentPage === 1}
              className="p-2 rounded-xl bg-white border border-zinc-200 text-zinc-600 hover:text-zinc-900 hover:bg-zinc-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors shadow-sm"
              aria-label="Previous page"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            {/* 페이지 번호 리스트 */}
            <div className="flex items-center gap-1 mx-2">
              {Array.from({ length: totalPages }, (_, i) => i + 1)
                .filter((p) => Math.abs(p - currentPage) <= 3 || p === 1 || p === totalPages)
                .map((p, idx, arr) => {
                  const prev = arr[idx - 1];
                  const isGap = prev && p - prev > 1;
                  const isCurrent = p === currentPage;

                  return (
                    <React.Fragment key={p}>
                      {isGap && <span className="px-1 text-zinc-400 text-xs">...</span>}
                      <button
                        type="button"
                        onClick={() => handlePageChange(p)}
                        className={`min-w-[36px] h-9 px-2 rounded-xl text-xs font-semibold transition-all ${
                          isCurrent
                            ? 'bg-zinc-900 text-white shadow-sm'
                            : 'bg-white border border-zinc-200 text-zinc-700 hover:bg-zinc-50 hover:text-zinc-950'
                        }`}
                      >
                        {p}
                      </button>
                    </React.Fragment>
                  );
                })}
            </div>

            {/* 다음 페이지 */}
            <button
              type="button"
              onClick={() => handlePageChange(currentPage + 1)}
              disabled={currentPage === totalPages}
              className="p-2 rounded-xl bg-white border border-zinc-200 text-zinc-600 hover:text-zinc-900 hover:bg-zinc-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors shadow-sm"
              aria-label="Next page"
            >
              <ChevronRight className="w-4 h-4" />
            </button>

            {/* 마지막 페이지로 */}
            <button
              type="button"
              onClick={() => handlePageChange(totalPages)}
              disabled={currentPage === totalPages}
              className="p-2 rounded-xl bg-white border border-zinc-200 text-zinc-600 hover:text-zinc-900 hover:bg-zinc-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors shadow-sm"
              aria-label="Last page"
            >
              <ChevronsRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </main>

      {/* 교과목 상세 모달 (장바구니 담기 버튼 숨김: hideCartButton={true}) */}
      <CourseDetailModal
        course={selectedCourseForDetail}
        isOpen={isDetailModalOpen}
        onClose={() => {
          setIsDetailModalOpen(false);
          setSelectedCourseForDetail(null);
        }}
        hideCartButton={true}
      />

      {/* 로그인 팝업 모달 */}
      <LoginModal
        isOpen={isLoginModalOpen}
        onClose={() => setIsLoginModalOpen(false)}
      />

      {/* 장바구니 팝업 드로어 */}
      <CartModal
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        cartItems={cartItems}
        totalCredits={cartTotalCredits}
        totalPrice={cartTotalPrice}
        onRemoveItem={removeFromCart}
        onClearCart={clearCart}
        onDetailClick={(course) => {
          setSelectedCourseForDetail(course);
          setIsDetailModalOpen(true);
        }}
      />

      {/* 수강 취소 확인 모달 ("결제가 취소되고 환불됩니다") */}
      {cancelModalOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="absolute inset-0" onClick={() => !cancellingOrderId && setCancelModalOrder(null)} />
          <div className="relative w-full max-w-sm bg-white rounded-3xl shadow-2xl border border-zinc-200 overflow-hidden z-10 p-6 text-center space-y-4 animate-in zoom-in-95 duration-200">
            <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>

            <div className="space-y-1.5">
              <h3 className="text-base font-bold text-zinc-900 tracking-tight">
                수강신청을 취소하시겠습니까?
              </h3>
              <p className="text-xs text-rose-600 font-semibold">
                결제가 취소되고 환불됩니다.
              </p>
              <p className="text-xs text-zinc-500 leading-relaxed pt-1">
                주문번호: <span className="font-mono font-bold text-zinc-800">{cancelModalOrder.order_number || cancelModalOrder.order_no}</span>
                <br />
                총 {cancelModalOrder.total_count}개 과목 ({cancelModalOrder.total_credits}학점)
                <br />
                환불 예정 금액: <span className="font-bold text-zinc-900">{cancelModalOrder.total_price.toLocaleString()}원</span>
              </p>
            </div>

            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCancelModalOrder(null)}
                disabled={!!cancellingOrderId}
                className="flex-1 py-2.5 px-3 rounded-xl border border-zinc-200 hover:border-zinc-300 text-zinc-700 hover:bg-zinc-100 text-xs font-semibold transition-colors disabled:opacity-50"
              >
                닫기
              </button>
              <button
                type="button"
                onClick={handleConfirmCancel}
                disabled={!!cancellingOrderId}
                className="flex-1 py-2.5 px-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold shadow-xs transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                {cancellingOrderId ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>취소 진행 중...</span>
                  </>
                ) : (
                  <span>취소 확정</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
