'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  ShoppingBag,
  Search,
  Filter,
  Download,
  Trash2,
  RefreshCw,
  X,
  CreditCard,
  Calendar,
  Clock,
  AlertCircle,
  CheckCircle2,
  XCircle,
  HelpCircle,
  Loader2,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  BookOpen,
  Award,
  AlertTriangle,
} from 'lucide-react';

interface OrderItem {
  id: string;
  order_id: string;
  course_id: number | null;
  교과목명: string;
  담당교수: string | null;
  시간표: string | null;
  이수구분: string | null;
  학점: number | null;
  수강가격: number | null;
}

interface OrderListItem {
  id: string;
  order_number: string;
  user_id: string;
  user_email: string;
  user_name: string;
  total_count: number;
  total_credits: number;
  total_price: number;
  payment_method: string | null;
  status: 'completed' | 'pending' | 'failed' | 'cancelled' | string;
  created_at: string;
  approved_at: string | null;
  cancelled_at: string | null;
  payment_key: string | null;
}

interface OrderDetailResponse {
  order: OrderListItem;
  items: OrderItem[];
}

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState<OrderListItem[]>([]);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [page, setPage] = useState<number>(1);
  const [pageSize] = useState<number>(20);

  // 필터 및 검색 상태
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [periodFilter, setPeriodFilter] = useState<string>('all');
  const [search, setSearch] = useState<string>('');
  const [debouncedSearch, setDebouncedSearch] = useState<string>('');

  const [loading, setLoading] = useState<boolean>(true);
  const [exporting, setExporting] = useState<boolean>(false);
  const [cleaningPending, setCleaningPending] = useState<boolean>(false);

  // 주문 상세 모달 상태
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [orderDetail, setOrderDetail] = useState<OrderDetailResponse | null>(null);
  const [loadingDetail, setLoadingDetail] = useState<boolean>(false);

  // 관리자 취소 모달/인풋 상태
  const [showCancelPrompt, setShowCancelPrompt] = useState<boolean>(false);
  const [cancelReasonInput, setCancelReasonInput] = useState<string>('');
  const [cancelling, setCancelling] = useState<boolean>(false);

  // 검색어 디바운싱
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  // 주문 목록 로드
  const fetchOrders = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({
        page: String(page),
        pageSize: String(pageSize),
        status: statusFilter,
        period: periodFilter,
        search: debouncedSearch,
      });

      const res = await fetch(`/api/admin/orders?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setOrders(data.orders || []);
        setTotalCount(data.totalCount || 0);
        setTotalPages(data.totalPages || 1);
      }
    } catch (e) {
      console.error('Failed to fetch orders:', e);
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, statusFilter, periodFilter, debouncedSearch]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  // 주문 상세 조회
  const handleOpenDetail = async (orderId: string) => {
    try {
      setSelectedOrderId(orderId);
      setLoadingDetail(true);
      setShowCancelPrompt(false);
      setCancelReasonInput('');
      const res = await fetch(`/api/admin/orders?orderId=${orderId}`);
      if (res.ok) {
        const data = await res.json();
        setOrderDetail(data);
      }
    } catch (e) {
      console.error('Failed to load order detail:', e);
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleCloseDetail = () => {
    setSelectedOrderId(null);
    setOrderDetail(null);
    setShowCancelPrompt(false);
    setCancelReasonInput('');
  };

  // CSV 다운로드
  const handleExportCsv = async () => {
    try {
      setExporting(true);
      const params = new URLSearchParams({
        export: 'true',
        status: statusFilter,
        period: periodFilter,
        search: debouncedSearch,
      });

      const res = await fetch(`/api/admin/orders?${params.toString()}`);
      if (!res.ok) throw new Error('Export failed');
      const data = await res.json();
      const exportList: OrderListItem[] = data.orders || [];

      if (exportList.length === 0) {
        alert('다운로드할 주문 내역이 없습니다.');
        return;
      }

      // CSV 생성
      const headers = [
        '주문번호',
        '사용자이메일',
        '사용자명',
        '과목수',
        '총학점',
        '결제금액',
        '결제수단',
        '상태',
        '주문일시',
        '승인일시',
        '취소일시',
        '결제키',
      ];

      const rows = exportList.map((o) => [
        `"${o.order_number}"`,
        `"${o.user_email}"`,
        `"${o.user_name}"`,
        o.total_count,
        o.total_credits,
        o.total_price,
        `"${o.payment_method || '-'}"`,
        `"${o.status}"`,
        `"${o.created_at ? new Date(o.created_at).toLocaleString('ko-KR') : '-'}"`,
        `"${o.approved_at ? new Date(o.approved_at).toLocaleString('ko-KR') : '-'}"`,
        `"${o.cancelled_at ? new Date(o.cancelled_at).toLocaleString('ko-KR') : '-'}"`,
        `"${o.payment_key || '-'}"`,
      ]);

      const csvContent = '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.setAttribute('href', url);
      link.setAttribute(
        'download',
        `orders_export_${new Date().toISOString().slice(0, 10)}.csv`
      );
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (e: any) {
      console.error(e);
      alert('CSV 다운로드 중 오류가 발생했습니다.');
    } finally {
      setExporting(false);
    }
  };

  // 30분 초과 미결제(pending) 일괄 'failed' 처리
  const handleCleanupPending = async () => {
    if (
      !confirm(
        '30분이 경과한 미결제(pending) 주문을 일괄 결제실패(failed)로 정리하시겠습니까?'
      )
    ) {
      return;
    }

    try {
      setCleaningPending(true);
      const res = await fetch('/api/admin/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'cleanupPending' }),
      });

      const data = await res.json();
      if (res.ok) {
        alert(data.message || '미결제 주문이 정리되었습니다.');
        fetchOrders();
      } else {
        alert(data.error || '미결제 정리 실패');
      }
    } catch (e) {
      console.error(e);
      alert('서버 요청 중 오류가 발생했습니다.');
    } finally {
      setCleaningPending(false);
    }
  };

  // 관리자 수강 취소 실행
  const handleAdminCancel = async () => {
    if (!orderDetail) return;
    const reason = cancelReasonInput.trim() || '관리자 직권 취소';

    try {
      setCancelling(true);
      const res = await fetch('/api/admin/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'cancel',
          orderId: orderDetail.order.order_number || orderDetail.order.id,
          cancelReason: reason,
        }),
      });

      const data = await res.json();
      if (res.ok) {
        alert('주문 취소 및 환불 처리가 완료되었습니다.');
        setShowCancelPrompt(false);
        // 주문 상세 및 목록 갱신
        handleOpenDetail(orderDetail.order.id);
        fetchOrders();
      } else {
        alert(data.message || data.error || '취소 처리에 실패했습니다.');
      }
    } catch (e: any) {
      console.error(e);
      alert('취소 요청 중 오류가 발생했습니다.');
    } finally {
      setCancelling(false);
    }
  };

  // 상태 배지 렌더러
  const renderStatusBadge = (status: string) => {
    const config: Record<string, { label: string; cls: string; icon: any }> = {
      completed: { label: '주문완료', cls: 'bg-emerald-100 text-emerald-800 border-emerald-200', icon: CheckCircle2 },
      cancelled: { label: '취소됨', cls: 'bg-zinc-100 text-zinc-600 border-zinc-200', icon: XCircle },
      pending: { label: '결제대기', cls: 'bg-amber-100 text-amber-800 border-amber-200', icon: Clock },
      failed: { label: '결제실패', cls: 'bg-rose-100 text-rose-800 border-rose-200', icon: AlertCircle },
    };
    const c = config[status] || { label: status, cls: 'bg-zinc-100 text-zinc-600 border-zinc-200', icon: HelpCircle };
    const Icon = c.icon;
    return (
      <span className={`inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full border ${c.cls}`}>
        <Icon className="w-3 h-3" />
        <span>{c.label}</span>
      </span>
    );
  };

  return (
    <div className="p-6 lg:p-8 space-y-6 max-w-7xl">
      {/* 1. 상단 타이틀 & 주요 액션 버튼 */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-zinc-200">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-zinc-900 flex items-center gap-2">
            <span>주문 관리</span>
            <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-blue-100 text-blue-700">
              총 {totalCount}건
            </span>
          </h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            전체 수강신청 주문 내역 및 결제/환불 상태를 관리합니다.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* 미결제 정리 버튼 */}
          <button
            type="button"
            onClick={handleCleanupPending}
            disabled={cleaningPending}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-xs font-semibold text-amber-800 hover:bg-amber-100 shadow-2xs transition-colors disabled:opacity-50"
            title="30분 초과 pending 주문을 failed 처리"
          >
            <Trash2 className={`w-3.5 h-3.5 ${cleaningPending ? 'animate-spin' : ''}`} />
            <span>미결제 정리</span>
          </button>

          {/* CSV 다운로드 버튼 */}
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={exporting}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-900 hover:bg-black text-white text-xs font-semibold shadow-2xs transition-colors disabled:opacity-50"
          >
            <Download className={`w-3.5 h-3.5 ${exporting ? 'animate-spin' : ''}`} />
            <span>{exporting ? '내보내는 중...' : 'CSV 다운로드'}</span>
          </button>

          {/* 새로고침 */}
          <button
            type="button"
            onClick={fetchOrders}
            disabled={loading}
            className="p-2 rounded-xl bg-white border border-zinc-200 text-zinc-600 hover:text-zinc-900 hover:bg-zinc-50 shadow-2xs transition-colors disabled:opacity-50"
            title="새로고침"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* 2. 필터 및 검색 바 */}
      <div className="flex flex-col lg:flex-row items-center justify-between gap-3 p-4 rounded-2xl bg-white border border-zinc-200 shadow-2xs">
        {/* 검색 인풋 (주문번호 / 이메일) */}
        <div className="relative w-full lg:w-80">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="주문번호 또는 이메일 검색..."
            className="w-full pl-9 pr-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-xs text-zinc-900 placeholder-zinc-400 focus:outline-none focus:border-zinc-400 focus:bg-white transition-all"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-zinc-400 hover:text-zinc-600"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* 상태 및 기간 필터 셀렉터 */}
        <div className="flex items-center gap-2 w-full lg:w-auto flex-wrap">
          {/* 상태 필터 */}
          <div className="flex items-center p-1 bg-zinc-100 rounded-xl border border-zinc-200 text-xs font-semibold">
            {[
              { id: 'all', label: '전체' },
              { id: 'completed', label: '주문완료' },
              { id: 'pending', label: '결제대기' },
              { id: 'failed', label: '결제실패' },
              { id: 'cancelled', label: '취소됨' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setStatusFilter(tab.id);
                  setPage(1);
                }}
                className={`px-2.5 py-1.5 rounded-lg transition-all ${
                  statusFilter === tab.id
                    ? 'bg-white text-zinc-950 shadow-2xs'
                    : 'text-zinc-600 hover:text-zinc-950'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* 기간 필터 */}
          <div className="flex items-center p-1 bg-zinc-100 rounded-xl border border-zinc-200 text-xs font-semibold">
            {[
              { id: 'all', label: '전체기간' },
              { id: 'today', label: '오늘' },
              { id: '7d', label: '최근 7일' },
              { id: '30d', label: '최근 30일' },
            ].map((pTab) => (
              <button
                key={pTab.id}
                type="button"
                onClick={() => {
                  setPeriodFilter(pTab.id);
                  setPage(1);
                }}
                className={`px-2.5 py-1.5 rounded-lg transition-all ${
                  periodFilter === pTab.id
                    ? 'bg-white text-zinc-950 shadow-2xs'
                    : 'text-zinc-600 hover:text-zinc-950'
                }`}
              >
                {pTab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 3. 주문 목록 테이블 */}
      <div className="rounded-2xl bg-white border border-zinc-200 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-zinc-50/80 border-b border-zinc-200 text-zinc-500 font-semibold">
                <th className="py-3 px-4">주문번호</th>
                <th className="py-3 px-4">사용자 이메일</th>
                <th className="py-3 px-4 text-center">과목 수</th>
                <th className="py-3 px-4 text-center">총 학점</th>
                <th className="py-3 px-4 text-right">결제금액</th>
                <th className="py-3 px-4">결제수단</th>
                <th className="py-3 px-4 text-center">상태</th>
                <th className="py-3 px-4">결제일시</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-16 text-center text-zinc-400">
                    <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-zinc-500" />
                    <span>주문 데이터를 불러오고 있습니다...</span>
                  </td>
                </tr>
              ) : orders.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-16 text-center text-zinc-400">
                    조건에 해당하는 주문 내역이 없습니다.
                  </td>
                </tr>
              ) : (
                orders.map((o) => (
                  <tr
                    key={o.id}
                    onClick={() => handleOpenDetail(o.id)}
                    className="cursor-pointer hover:bg-zinc-50/80 transition-colors"
                  >
                    {/* 주문번호 */}
                    <td className="py-3.5 px-4 font-mono font-bold text-zinc-900">
                      {o.order_number}
                    </td>

                    {/* 사용자 이메일 & 이름 */}
                    <td className="py-3.5 px-4 font-medium text-zinc-700">
                      <div>
                        <span>{o.user_email}</span>
                        {o.user_name && o.user_name !== '사용자' && (
                          <span className="text-[10px] text-zinc-400 block">
                            {o.user_name}
                          </span>
                        )}
                      </div>
                    </td>

                    {/* 과목 수 */}
                    <td className="py-3.5 px-4 text-center font-semibold text-zinc-700">
                      {o.total_count}과목
                    </td>

                    {/* 총 학점 */}
                    <td className="py-3.5 px-4 text-center font-bold text-blue-600">
                      {o.total_credits}학점
                    </td>

                    {/* 결제금액 */}
                    <td className="py-3.5 px-4 text-right font-extrabold text-zinc-950 font-mono">
                      {o.total_price.toLocaleString()}원
                    </td>

                    {/* 결제수단 */}
                    <td className="py-3.5 px-4 text-zinc-600 font-medium">
                      {o.payment_method || '-'}
                    </td>

                    {/* 상태 뱃지 */}
                    <td className="py-3.5 px-4 text-center">
                      {renderStatusBadge(o.status)}
                    </td>

                    {/* 결제일시 */}
                    <td className="py-3.5 px-4 text-zinc-500 font-mono text-[11px]">
                      {o.approved_at
                        ? new Date(o.approved_at).toLocaleString('ko-KR')
                        : new Date(o.created_at).toLocaleString('ko-KR')}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* 페이지네이션 */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-zinc-100 bg-zinc-50/50">
            <span className="text-xs text-zinc-500">
              전체 {totalCount}건 중 {(page - 1) * pageSize + 1} -{' '}
              {Math.min(page * pageSize, totalCount)}건
            </span>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPage(1)}
                disabled={page === 1}
                className="p-1.5 rounded-lg border border-zinc-200 bg-white text-zinc-600 hover:text-zinc-900 disabled:opacity-40 transition-colors shadow-2xs"
                title="첫 페이지"
              >
                <ChevronsLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setPage((p) => Math.max(p - 1, 1))}
                disabled={page === 1}
                className="p-1.5 rounded-lg border border-zinc-200 bg-white text-zinc-600 hover:text-zinc-900 disabled:opacity-40 transition-colors shadow-2xs"
                title="이전 페이지"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>

              <span className="text-xs font-semibold px-2 text-zinc-800">
                {page} / {totalPages}
              </span>

              <button
                type="button"
                onClick={() => setPage((p) => Math.min(p + 1, totalPages))}
                disabled={page === totalPages}
                className="p-1.5 rounded-lg border border-zinc-200 bg-white text-zinc-600 hover:text-zinc-900 disabled:opacity-40 transition-colors shadow-2xs"
                title="다음 페이지"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setPage(totalPages)}
                disabled={page === totalPages}
                className="p-1.5 rounded-lg border border-zinc-200 bg-white text-zinc-600 hover:text-zinc-900 disabled:opacity-40 transition-colors shadow-2xs"
                title="마지막 페이지"
              >
                <ChevronsRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 4. 주문 상세 모달 */}
      {selectedOrderId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="absolute inset-0" onClick={handleCloseDetail} />

          <div className="relative w-full max-w-2xl bg-white rounded-3xl shadow-2xl border border-zinc-200/90 overflow-hidden z-10 animate-in zoom-in-95 duration-200 text-zinc-900 flex flex-col max-h-[90vh]">
            
            {/* 상단 모달 헤더 */}
            <div className="px-6 py-4 border-b border-zinc-100 flex items-center justify-between bg-zinc-50/70">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-zinc-900 text-white flex items-center justify-center">
                  <ShoppingBag className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-zinc-900">
                    주문 상세 정보
                  </h3>
                  <p className="text-[11px] font-mono text-zinc-500">
                    {orderDetail?.order?.order_number || selectedOrderId}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleCloseDetail}
                className="p-1.5 rounded-xl text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {loadingDetail || !orderDetail ? (
              <div className="py-20 flex flex-col items-center justify-center text-zinc-400">
                <Loader2 className="w-7 h-7 animate-spin text-zinc-500 mb-2" />
                <p className="text-xs">주문 상세 정보를 불러오는 중...</p>
              </div>
            ) : (
              <div className="p-6 space-y-6 overflow-y-auto flex-1 text-xs">
                
                {/* 1) 결제 및 주문 핵심 메타데이터 */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 rounded-2xl bg-zinc-50 border border-zinc-200/70">
                  <div>
                    <span className="text-zinc-400 block text-[11px]">주문 상태</span>
                    <div className="mt-1">{renderStatusBadge(orderDetail.order.status)}</div>
                  </div>
                  <div>
                    <span className="text-zinc-400 block text-[11px]">총 결제금액</span>
                    <span className="font-extrabold text-sm text-zinc-950 font-mono block mt-1">
                      {orderDetail.order.total_price.toLocaleString()}원
                    </span>
                  </div>
                  <div>
                    <span className="text-zinc-400 block text-[11px]">결제 수단</span>
                    <span className="font-semibold text-zinc-800 block mt-1">
                      {orderDetail.order.payment_method || '미지정'}
                    </span>
                  </div>
                  <div>
                    <span className="text-zinc-400 block text-[11px]">신청 학생</span>
                    <span className="font-semibold text-zinc-800 truncate block mt-1" title={orderDetail.order.user_email}>
                      {orderDetail.order.user_email}
                    </span>
                  </div>
                </div>

                {/* 2) 토스 결제 키 및 일시 상세 */}
                <div className="p-4 rounded-2xl bg-white border border-zinc-200 space-y-2 text-xs">
                  <h4 className="font-bold text-zinc-900 pb-1 border-b border-zinc-100">
                    결제 인증 및 처리 일시
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                    <div>
                      <span className="text-zinc-400">결제 키 (payment_key): </span>
                      <span className="font-mono text-zinc-800 break-all">
                        {orderDetail.order.payment_key || '없음 (미승인/미결제)'}
                      </span>
                    </div>
                    <div>
                      <span className="text-zinc-400">주문 접수일시: </span>
                      <span className="font-mono text-zinc-800">
                        {new Date(orderDetail.order.created_at).toLocaleString('ko-KR')}
                      </span>
                    </div>
                    <div>
                      <span className="text-zinc-400">승인일시 (approved_at): </span>
                      <span className="font-mono text-zinc-800">
                        {orderDetail.order.approved_at
                          ? new Date(orderDetail.order.approved_at).toLocaleString('ko-KR')
                          : '-'}
                      </span>
                    </div>
                    <div>
                      <span className="text-zinc-400">취소일시 (cancelled_at): </span>
                      <span className="font-mono text-zinc-800">
                        {orderDetail.order.cancelled_at
                          ? new Date(orderDetail.order.cancelled_at).toLocaleString('ko-KR')
                          : '-'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* 3) 신청 교과목 목록 (order_items) */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="font-bold text-zinc-900 flex items-center gap-1.5">
                      <BookOpen className="w-3.5 h-3.5 text-zinc-700" />
                      <span>신청 교과목 목록 ({orderDetail.items.length})</span>
                    </h4>
                    <span className="font-semibold text-blue-600">
                      총 {orderDetail.order.total_credits}학점
                    </span>
                  </div>

                  <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                    {orderDetail.items.map((item, idx) => (
                      <div
                        key={item.id || idx}
                        className="p-3 rounded-2xl bg-zinc-50 border border-zinc-200 flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-zinc-200 text-zinc-700 flex-shrink-0">
                              {item.이수구분 || '교양'}
                            </span>
                            <span className="font-bold text-zinc-900 truncate">
                              {item.교과목명}
                            </span>
                          </div>
                          <p className="text-[11px] text-zinc-400 mt-0.5">
                            {item.담당교수 || '미배정'} 교수님 · {item.시간표 || '시간 미지정'}
                          </p>
                        </div>

                        <div className="text-right flex-shrink-0">
                          <span className="font-semibold text-blue-600 block">
                            {item.학점}학점
                          </span>
                          <span className="font-bold text-zinc-900 font-mono text-[11px]">
                            {(Number(item.수강가격) || 0).toLocaleString()}원
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* 4) 'completed' 주문일 경우 관리자 취소 기능 */}
                {orderDetail.order.status === 'completed' && (
                  <div className="pt-3 border-t border-zinc-100">
                    {!showCancelPrompt ? (
                      <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-between gap-3">
                        <div>
                          <p className="font-bold text-rose-900 text-xs">
                            수강신청 취소 및 결제 환불
                          </p>
                          <p className="text-[11px] text-rose-700 mt-0.5">
                            관리자 권한으로 본 주문을 취소하고 토스 결제 환불을 진행합니다.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setShowCancelPrompt(true)}
                          className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold text-xs transition-colors shadow-2xs flex-shrink-0"
                        >
                          관리자 취소
                        </button>
                      </div>
                    ) : (
                      <div className="p-4 rounded-2xl bg-rose-50 border border-rose-300 space-y-3 animate-in fade-in duration-150">
                        <div className="flex items-center gap-2 text-rose-900 font-bold text-xs">
                          <AlertTriangle className="w-4 h-4 text-rose-600" />
                          <span>관리자 취소 사유를 입력해주세요</span>
                        </div>
                        <input
                          type="text"
                          value={cancelReasonInput}
                          onChange={(e) => setCancelReasonInput(e.target.value)}
                          placeholder="예: 학생 유선 요청 취소, 정원 초과 등"
                          className="w-full px-3 py-2 bg-white border border-rose-200 rounded-xl text-xs text-zinc-900 placeholder-zinc-400 focus:outline-none focus:border-rose-400"
                        />
                        <div className="flex items-center justify-end gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => setShowCancelPrompt(false)}
                            disabled={cancelling}
                            className="px-3 py-1.5 rounded-lg bg-zinc-200 text-zinc-700 hover:bg-zinc-300 font-medium text-xs transition-colors"
                          >
                            닫기
                          </button>
                          <button
                            type="button"
                            onClick={handleAdminCancel}
                            disabled={cancelling}
                            className="px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-semibold text-xs transition-colors shadow-2xs flex items-center gap-1.5 disabled:opacity-50"
                          >
                            {cancelling ? (
                              <>
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                <span>취소 처리 중...</span>
                              </>
                            ) : (
                              <span>취소 및 환불 확정</span>
                            )}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

              </div>
            )}

            {/* 하단 닫기 */}
            <div className="px-6 py-3 bg-zinc-50 border-t border-zinc-100 flex justify-end">
              <button
                type="button"
                onClick={handleCloseDetail}
                className="px-4 py-2 rounded-xl bg-zinc-900 hover:bg-black text-white text-xs font-semibold transition-colors"
              >
                확인 완료
              </button>
            </div>

          </div>
        </div>
      )}
    </div>
  );
}
