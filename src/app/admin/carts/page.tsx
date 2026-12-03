'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  ShoppingCart,
  TrendingUp,
  AlertCircle,
  Users,
  Trash2,
  RefreshCw,
  Clock,
  ArrowRight,
  BookOpen,
  CreditCard,
  CheckCircle2,
  XCircle,
  Loader2,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
  X,
} from 'lucide-react';

interface CartCourseStat {
  rank: number;
  courseId: number;
  courseName: string;
  professor: string;
  category: string;
  area: string;
  price: number;
  cartCount: number;
  orderCount: number;
  conversionRate: number;
}

interface UserCartGroup {
  userId: string;
  userEmail: string;
  userName: string;
  count: number;
  totalAmount: number;
  lastAddedAt: string;
  items: Array<{
    courseName: string;
    professor: string;
    price: number;
    addedAt: string;
  }>;
}

interface CartsDataResponse {
  totalCartItemsCount: number;
  staleItemsCount: number;
  topCarts: CartCourseStat[];
  unpurchasedCourses: CartCourseStat[];
  userCarts: UserCartGroup[];
}

export default function AdminCartsPage() {
  const [data, setData] = useState<CartsDataResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [activeTab, setActiveTab] = useState<'top' | 'unpurchased' | 'users'>('top');

  // 사용자별 장바구니 펼침 상태
  const [expandedUsers, setExpandedUsers] = useState<Record<string, boolean>>({});

  // 7일 방치 삭제 확인 모달
  const [cleanupModalOpen, setCleanupModalOpen] = useState<boolean>(false);
  const [cleaning, setCleaning] = useState<boolean>(false);

  const fetchCartsData = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/admin/carts');
      if (res.ok) {
        const json = await res.json();
        setData(json);
      }
    } catch (e) {
      console.error('Failed to load carts data:', e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCartsData();
  }, [fetchCartsData]);

  const toggleUserExpand = (userId: string) => {
    setExpandedUsers((prev) => ({
      ...prev,
      [userId]: !prev[userId],
    }));
  };

  // 7일 방치 항목 일괄 삭제 실행
  const handleConfirmCleanup = async () => {
    try {
      setCleaning(true);
      const res = await fetch('/api/admin/carts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'cleanupStale' }),
      });

      const json = await res.json();
      if (res.ok) {
        alert(json.message || '방치된 장바구니 항목이 삭제되었습니다.');
        setCleanupModalOpen(false);
        fetchCartsData();
      } else {
        alert(json.error || '삭제 처리에 실패했습니다.');
      }
    } catch (e) {
      console.error(e);
      alert('서버 요청 중 오류가 발생했습니다.');
    } finally {
      setCleaning(false);
    }
  };

  return (
    <div className="p-6 lg:p-8 space-y-6 max-w-7xl">
      {/* 1. 상단 타이틀 & 7일 방치 삭제 버튼 */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-zinc-200">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-zinc-900 flex items-center gap-2">
            <span>장바구니 현황</span>
            <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-blue-100 text-blue-700">
              담긴 항목 총 {data?.totalCartItemsCount || 0}개
            </span>
          </h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            학생들의 수강 희망 과목 담기 추이와 결제 전환율 및 미결제 방치 현황을 분석합니다.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {/* 7일 방치 장바구니 정리 버튼 */}
          <button
            type="button"
            onClick={() => setCleanupModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 hover:bg-rose-100 text-xs font-semibold shadow-2xs transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5 text-rose-600" />
            <span>7일 방치 장바구니 정리</span>
            {data && data.staleItemsCount > 0 && (
              <span className="ml-1 px-1.5 py-0.2 rounded-full bg-rose-600 text-white text-[10px]">
                {data.staleItemsCount}
              </span>
            )}
          </button>

          {/* 새로고침 */}
          <button
            type="button"
            onClick={fetchCartsData}
            disabled={loading}
            className="p-2 rounded-xl bg-white border border-zinc-200 text-zinc-600 hover:text-zinc-900 hover:bg-zinc-50 shadow-2xs transition-colors disabled:opacity-50"
            title="새로고침"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* 2. 상단 요약 KPI 카드 3개 */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-5 rounded-2xl bg-white border border-zinc-200 shadow-2xs space-y-2">
          <div className="flex items-center justify-between text-zinc-500">
            <span className="text-xs font-semibold">장바구니 활성 학생 수</span>
            <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold tracking-tight text-zinc-900">
            {loading ? '-' : `${data?.userCarts.length || 0}명`}
          </div>
          <p className="text-[11px] text-zinc-400">현재 1개 이상 담아둔 사용자</p>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-zinc-200 shadow-2xs space-y-2">
          <div className="flex items-center justify-between text-zinc-500">
            <span className="text-xs font-semibold">미결제 방치 과목 수</span>
            <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <AlertCircle className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold tracking-tight text-zinc-900">
            {loading ? '-' : `${data?.unpurchasedCourses.length || 0}개`}
          </div>
          <p className="text-[11px] text-zinc-400">담겼지만 아직 결제 확정 0건</p>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-zinc-200 shadow-2xs space-y-2">
          <div className="flex items-center justify-between text-zinc-500">
            <span className="text-xs font-semibold">7일 이상 경과 방치 항목</span>
            <div className="w-8 h-8 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold tracking-tight text-zinc-900">
            {loading ? '-' : `${data?.staleItemsCount || 0}건`}
          </div>
          <p className="text-[11px] text-zinc-400">정리 대상 오래된 장바구니</p>
        </div>
      </div>

      {/* 3. 탭 네비게이션 */}
      <div className="flex items-center p-1 bg-zinc-100 rounded-2xl border border-zinc-200 w-full sm:w-fit text-xs font-semibold">
        <button
          type="button"
          onClick={() => setActiveTab('top')}
          className={`flex-1 sm:flex-initial px-4 py-2 rounded-xl transition-all flex items-center justify-center gap-1.5 ${
            activeTab === 'top'
              ? 'bg-white text-zinc-950 shadow-2xs'
              : 'text-zinc-600 hover:text-zinc-950'
          }`}
        >
          <TrendingUp className="w-3.5 h-3.5" />
          <span>많이 담긴 교과목 TOP 20</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('unpurchased')}
          className={`flex-1 sm:flex-initial px-4 py-2 rounded-xl transition-all flex items-center justify-center gap-1.5 ${
            activeTab === 'unpurchased'
              ? 'bg-white text-zinc-950 shadow-2xs'
              : 'text-zinc-600 hover:text-zinc-950'
          }`}
        >
          <AlertCircle className="w-3.5 h-3.5" />
          <span>미결제 교과목 목록</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('users')}
          className={`flex-1 sm:flex-initial px-4 py-2 rounded-xl transition-all flex items-center justify-center gap-1.5 ${
            activeTab === 'users'
              ? 'bg-white text-zinc-950 shadow-2xs'
              : 'text-zinc-600 hover:text-zinc-950'
          }`}
        >
          <Users className="w-3.5 h-3.5" />
          <span>사용자별 장바구니 ({data?.userCarts.length || 0})</span>
        </button>
      </div>

      {/* 4. 탭별 컨텐츠 */}

      {/* [TAB 1] 많이 담긴 교과목 TOP 20 */}
      {activeTab === 'top' && (
        <div className="rounded-2xl bg-white border border-zinc-200 shadow-2xs overflow-hidden">
          <div className="p-4 border-b border-zinc-100 flex items-center justify-between">
            <h2 className="text-sm font-bold text-zinc-900 flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-blue-600" />
              <span>많이 담긴 교과목 TOP 20 및 결제 전환율</span>
            </h2>
            <span className="text-[11px] text-zinc-400">
              담긴 수 대비 실제 결제 전환율(%) 분석
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-zinc-50/80 border-b border-zinc-200 text-zinc-500 font-semibold">
                  <th className="py-3 px-4 text-center">순위</th>
                  <th className="py-3 px-4">교과목명 / 이수구분</th>
                  <th className="py-3 px-4">담당교수</th>
                  <th className="py-3 px-4 text-center">담긴 수</th>
                  <th className="py-3 px-4 text-center">실제 결제 전환 수</th>
                  <th className="py-3 px-4 text-center">전환율</th>
                  <th className="py-3 px-4 text-right">수강가격</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="py-16 text-center text-zinc-400">
                      <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-zinc-500" />
                      <span>장바구니 통계를 집계하고 있습니다...</span>
                    </td>
                  </tr>
                ) : !data?.topCarts?.length ? (
                  <tr>
                    <td colSpan={7} className="py-16 text-center text-zinc-400">
                      장바구니에 담긴 교과목 데이터가 없습니다.
                    </td>
                  </tr>
                ) : (
                  data.topCarts.map((item) => (
                    <tr key={item.courseId} className="hover:bg-zinc-50/80 transition-colors">
                      <td className="py-3.5 px-4 text-center">
                        <span
                          className={`w-6 h-6 rounded-lg inline-flex items-center justify-center font-bold text-xs ${
                            item.rank <= 3
                              ? 'bg-zinc-900 text-white'
                              : 'bg-zinc-100 text-zinc-700'
                          }`}
                        >
                          {item.rank}
                        </span>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-zinc-900">{item.courseName}</span>
                          <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-zinc-100 text-zinc-600">
                            {item.category}
                          </span>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 font-medium text-zinc-700">
                        {item.professor} 교수님
                      </td>

                      <td className="py-3.5 px-4 text-center font-bold text-blue-600">
                        {item.cartCount}회
                      </td>

                      <td className="py-3.5 px-4 text-center font-bold text-emerald-600">
                        {item.orderCount}건
                      </td>

                      <td className="py-3.5 px-4 text-center">
                        <div className="inline-flex items-center gap-1.5 font-bold">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] ${
                              item.conversionRate >= 50
                                ? 'bg-emerald-100 text-emerald-800'
                                : item.conversionRate > 0
                                ? 'bg-blue-100 text-blue-800'
                                : 'bg-zinc-100 text-zinc-500'
                            }`}
                          >
                            {item.conversionRate}%
                          </span>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 text-right font-extrabold text-zinc-950 font-mono">
                        {item.price.toLocaleString()}원
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* [TAB 2] 장바구니에 담겨 있지만 결제하지 않은 교과목 목록 */}
      {activeTab === 'unpurchased' && (
        <div className="rounded-2xl bg-white border border-zinc-200 shadow-2xs overflow-hidden">
          <div className="p-4 border-b border-zinc-100 flex items-center justify-between">
            <h2 className="text-sm font-bold text-zinc-900 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-amber-500" />
              <span>장바구니 담김 후 결제 이력 0건인 교과목</span>
            </h2>
            <span className="text-[11px] text-zinc-400">
              수강신청 확정이 발생하지 않은 강좌 목록
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-zinc-50/80 border-b border-zinc-200 text-zinc-500 font-semibold">
                  <th className="py-3 px-4">교과목명</th>
                  <th className="py-3 px-4">이수구분 / 영역</th>
                  <th className="py-3 px-4">담당교수</th>
                  <th className="py-3 px-4 text-center">장바구니 담긴 수</th>
                  <th className="py-3 px-4 text-center">결제 상태</th>
                  <th className="py-3 px-4 text-right">수강가격</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="py-16 text-center text-zinc-400">
                      <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-zinc-500" />
                      <span>데이터를 집계하고 있습니다...</span>
                    </td>
                  </tr>
                ) : !data?.unpurchasedCourses?.length ? (
                  <tr>
                    <td colSpan={6} className="py-16 text-center text-zinc-400">
                      결제되지 않은 교과목이 없습니다.
                    </td>
                  </tr>
                ) : (
                  data.unpurchasedCourses.map((c) => (
                    <tr key={c.courseId} className="hover:bg-zinc-50/80 transition-colors">
                      <td className="py-3.5 px-4 font-bold text-zinc-900">
                        {c.courseName}
                      </td>

                      <td className="py-3.5 px-4 text-zinc-600">
                        <span>{c.category}</span>
                        {c.area && c.area !== '-' && (
                          <span className="text-zinc-400 ml-1">· {c.area}</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 font-medium text-zinc-700">
                        {c.professor} 교수님
                      </td>

                      <td className="py-3.5 px-4 text-center font-bold text-amber-600">
                        {c.cartCount}명 보관 중
                      </td>

                      <td className="py-3.5 px-4 text-center">
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-zinc-100 text-zinc-500 border border-zinc-200">
                          결제 전환 없음 (0건)
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-right font-extrabold text-zinc-950 font-mono">
                        {c.price.toLocaleString()}원
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* [TAB 3] 사용자별 장바구니 목록 (이메일, 담긴 과목 수, 합계 금액, 마지막 담은 시각) */}
      {activeTab === 'users' && (
        <div className="rounded-2xl bg-white border border-zinc-200 shadow-2xs overflow-hidden">
          <div className="p-4 border-b border-zinc-100 flex items-center justify-between">
            <h2 className="text-sm font-bold text-zinc-900 flex items-center gap-2">
              <Users className="w-4 h-4 text-zinc-800" />
              <span>사용자별 장바구니 보관 목록</span>
            </h2>
            <span className="text-[11px] text-zinc-400">
              클릭 시 담겨 있는 세부 과목 목록 확인 가능
            </span>
          </div>

          {loading ? (
            <div className="py-20 text-center text-zinc-400">
              <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-zinc-500" />
              <span>사용자별 장바구니 데이터를 불러오고 있습니다...</span>
            </div>
          ) : !data?.userCarts?.length ? (
            <div className="py-20 text-center text-zinc-400 text-xs">
              현재 장바구니에 상품을 보관 중인 사용자가 없습니다.
            </div>
          ) : (
            <div className="divide-y divide-zinc-100">
              {data.userCarts.map((userGroup) => {
                const isExpanded = Boolean(expandedUsers[userGroup.userId]);

                return (
                  <div key={userGroup.userId} className="transition-colors">
                    {/* 사용자 요약 헤더 행 */}
                    <div
                      onClick={() => toggleUserExpand(userGroup.userId)}
                      className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer hover:bg-zinc-50 text-xs"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center font-bold text-xs flex-shrink-0">
                          {userGroup.userEmail.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-zinc-900">
                              {userGroup.userEmail}
                            </span>
                            {userGroup.userName && userGroup.userName !== '사용자' && (
                              <span className="text-[11px] text-zinc-400">
                                ({userGroup.userName})
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-zinc-400 flex items-center gap-1 mt-0.5">
                            <Clock className="w-3 h-3 text-zinc-400" />
                            <span>마지막 담은 시각: </span>
                            <span className="font-mono">
                              {new Date(userGroup.lastAddedAt).toLocaleString('ko-KR')}
                            </span>
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-5">
                        <div className="text-right">
                          <span className="font-bold text-zinc-700 block">
                            담긴 과목 {userGroup.count}개
                          </span>
                          <span className="font-extrabold text-zinc-950 font-mono text-xs">
                            합계 {userGroup.totalAmount.toLocaleString()}원
                          </span>
                        </div>
                        <div className="p-1 rounded-lg text-zinc-400">
                          {isExpanded ? (
                            <ChevronUp className="w-4 h-4" />
                          ) : (
                            <ChevronDown className="w-4 h-4" />
                          )}
                        </div>
                      </div>
                    </div>

                    {/* 펼쳐지는 세부 과목 목록 */}
                    {isExpanded && (
                      <div className="px-5 pb-4 pt-1 bg-zinc-50/70 border-t border-zinc-100 space-y-2 text-xs">
                        <div className="text-[11px] font-semibold text-zinc-500 py-1">
                          담겨 있는 교과목 ({userGroup.items.length})
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                          {userGroup.items.map((c, i) => (
                            <div
                              key={i}
                              className="p-3 rounded-xl bg-white border border-zinc-200/80 flex items-center justify-between gap-2"
                            >
                              <div className="min-w-0">
                                <span className="font-bold text-zinc-900 truncate block">
                                  {c.courseName}
                                </span>
                                <span className="text-[11px] text-zinc-400">
                                  {c.professor} 교수님
                                </span>
                              </div>
                              <span className="font-extrabold text-zinc-900 font-mono flex-shrink-0">
                                {c.price.toLocaleString()}원
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 5. 7일 초과 방치 장바구니 일괄 삭제 확인 모달 */}
      {cleanupModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="absolute inset-0" onClick={() => setCleanupModalOpen(false)} />

          <div className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl border border-zinc-200/90 overflow-hidden z-10 animate-in zoom-in-95 duration-200 text-zinc-900 p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center flex-shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-zinc-900">
                  7일 방치 장바구니 정리 확인
                </h3>
                <p className="text-xs text-zinc-500 mt-0.5">
                  장바구니 담긴 지 7일이 넘은 미결제 항목을 삭제합니다.
                </p>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-rose-50/70 border border-rose-200 text-xs text-rose-900 space-y-1.5 leading-relaxed">
              <p className="font-bold">
                정리 대상 항목: 총 {data?.staleItemsCount || 0}건
              </p>
              <p className="text-[11px] text-rose-700">
                삭제 시 사용자의 장바구니에서 해당 과목이 제거되며, 이는 복구되지 않습니다. 계속 진행하시겠습니까?
              </p>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCleanupModalOpen(false)}
                disabled={cleaning}
                className="px-4 py-2 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-700 font-semibold text-xs"
              >
                취소
              </button>
              <button
                type="button"
                onClick={handleConfirmCleanup}
                disabled={cleaning}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold text-xs flex items-center gap-1.5 shadow-2xs disabled:opacity-50"
              >
                {cleaning && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>확인 및 삭제</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
