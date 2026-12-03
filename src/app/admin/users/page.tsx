'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Image from 'next/image';
import {
  Users,
  Search,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  RefreshCw,
  X,
  ShoppingBag,
  ShoppingCart,
  Calendar,
  Clock,
  Mail,
  User as UserIcon,
  CreditCard,
  Loader2,
  ExternalLink,
  BookOpen,
  Award,
} from 'lucide-react';

interface UserListItem {
  id: string;
  email: string;
  full_name: string;
  avatar_url: string | null;
  provider: string | null;
  created_at: string;
  last_sign_in_at: string;
  order_count: number;
  total_spent: number;
  cart_count: number;
}

interface UserDetailData {
  user: {
    id: string;
    email: string;
    full_name: string;
    avatar_url: string | null;
    provider: string | null;
    created_at: string;
    last_sign_in_at: string;
  };
  orders: Array<{
    id: string;
    order_number: string;
    total_count: number;
    total_credits: number;
    total_price: number;
    status: string;
    created_at: string;
    approved_at: string | null;
  }>;
  cartItems: Array<{
    id: string;
    course_id: number;
    added_at: string;
    courses: {
      순번: number;
      교과목명: string;
      담당교수: string;
      학점: number;
      수강가격: number;
      이수구분: string;
      이수영역: string;
      강의실?: string;
    };
  }>;
}

export default function AdminUsersPage() {
  const [users, setUsers] = useState<UserListItem[]>([]);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [page, setPage] = useState<number>(1);
  const [pageSize] = useState<number>(20);

  const [search, setSearch] = useState<string>('');
  const [debouncedSearch, setDebouncedSearch] = useState<string>('');
  const [sortBy, setSortBy] = useState<'createdAt' | 'totalSpent'>('createdAt');
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc');

  const [loading, setLoading] = useState<boolean>(true);

  // 슬라이드 패널 상태
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [detailData, setDetailData] = useState<UserDetailData | null>(null);
  const [loadingDetail, setLoadingDetail] = useState<boolean>(false);

  // 검색어 디바운싱
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  // 회원 목록 호출
  const fetchUsers = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({
        page: String(page),
        pageSize: String(pageSize),
        search: debouncedSearch,
        sortBy,
        sortOrder,
      });

      const res = await fetch(`/api/admin/users?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setUsers(data.users || []);
        setTotalCount(data.totalCount || 0);
        setTotalPages(data.totalPages || 1);
      }
    } catch (e) {
      console.error('Failed to fetch users:', e);
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, debouncedSearch, sortBy, sortOrder]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  // 회원 상세 패널 로드
  const handleSelectUser = async (userItem: UserListItem) => {
    try {
      setSelectedUserId(userItem.id);
      setLoadingDetail(true);
      const res = await fetch(`/api/admin/users?userId=${userItem.id}`);
      if (res.ok) {
        const data = await res.json();
        setDetailData(data);
      }
    } catch (e) {
      console.error('Failed to load user detail:', e);
    } finally {
      setLoadingDetail(false);
    }
  };

  const closePanel = () => {
    setSelectedUserId(null);
    setDetailData(null);
  };

  return (
    <div className="p-6 lg:p-8 space-y-6 max-w-7xl relative">
      {/* 1. 상단 타이틀 및 통계 요약 */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-zinc-200">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-zinc-900 flex items-center gap-2">
            <span>회원 관리</span>
            <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-blue-100 text-blue-700">
              총 {totalCount}명
            </span>
          </h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            등록된 수강 학생 목록과 주문 및 장바구니 현황을 관리합니다.
          </p>
        </div>

        <button
          type="button"
          onClick={fetchUsers}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-zinc-200 text-xs font-semibold text-zinc-700 hover:text-zinc-950 hover:bg-zinc-50 shadow-xs transition-colors self-start sm:self-auto disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>새로고침</span>
        </button>
      </div>

      {/* 2. 필터 및 검색 바 */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-4 rounded-2xl bg-white border border-zinc-200 shadow-2xs">
        {/* 검색 인풋 (이름/이메일) */}
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="이름 또는 이메일 검색..."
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

        {/* 정렬 드롭다운 (가입일순 / 결제금액순) */}
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <div className="flex items-center gap-1 p-1 bg-zinc-100 rounded-xl border border-zinc-200 text-xs font-semibold">
            <button
              type="button"
              onClick={() => {
                if (sortBy === 'createdAt') {
                  setSortOrder(sortOrder === 'desc' ? 'asc' : 'desc');
                } else {
                  setSortBy('createdAt');
                  setSortOrder('desc');
                }
              }}
              className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1 ${
                sortBy === 'createdAt'
                  ? 'bg-white text-zinc-950 shadow-xs'
                  : 'text-zinc-600 hover:text-zinc-950'
              }`}
            >
              <span>가입일순</span>
              {sortBy === 'createdAt' && (
                <span className="text-[10px] text-zinc-400">
                  ({sortOrder === 'desc' ? '최신' : '과거'})
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                if (sortBy === 'totalSpent') {
                  setSortOrder(sortOrder === 'desc' ? 'asc' : 'desc');
                } else {
                  setSortBy('totalSpent');
                  setSortOrder('desc');
                }
              }}
              className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1 ${
                sortBy === 'totalSpent'
                  ? 'bg-white text-zinc-950 shadow-xs'
                  : 'text-zinc-600 hover:text-zinc-950'
              }`}
            >
              <span>결제금액순</span>
              {sortBy === 'totalSpent' && (
                <span className="text-[10px] text-zinc-400">
                  ({sortOrder === 'desc' ? '높은순' : '낮은순'})
                </span>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* 3. 회원 목록 테이블 */}
      <div className="rounded-2xl bg-white border border-zinc-200 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-zinc-50/80 border-b border-zinc-200 text-zinc-500 font-semibold">
                <th className="py-3 px-4">회원 (이름/프로필)</th>
                <th className="py-3 px-4">이메일</th>
                <th className="py-3 px-4">가입일</th>
                <th className="py-3 px-4">최근 로그인</th>
                <th className="py-3 px-4 text-center">주문 수</th>
                <th className="py-3 px-4 text-right">총 결제금액</th>
                <th className="py-3 px-4 text-center">장바구니</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-16 text-center text-zinc-400">
                    <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-zinc-500" />
                    <span>회원 데이터를 불러오고 있습니다...</span>
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-16 text-center text-zinc-400">
                    등록된 회원이 없습니다.
                  </td>
                </tr>
              ) : (
                users.map((u) => {
                  const isSelected = selectedUserId === u.id;

                  return (
                    <tr
                      key={u.id}
                      onClick={() => handleSelectUser(u)}
                      className={`cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-blue-50/70 hover:bg-blue-50'
                          : 'hover:bg-zinc-50/80'
                      }`}
                    >
                      {/* 프로필 사진 & 이름 */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <div className="relative w-8 h-8 rounded-full overflow-hidden bg-zinc-100 border border-zinc-200 flex items-center justify-center text-zinc-500 flex-shrink-0">
                            {u.avatar_url ? (
                              <Image
                                src={u.avatar_url}
                                alt={u.full_name}
                                fill
                                sizes="32px"
                                className="object-cover"
                                unoptimized
                              />
                            ) : (
                              <UserIcon className="w-4 h-4 text-zinc-400" />
                            )}
                          </div>
                          <div>
                            <span className="font-bold text-zinc-900 block">
                              {u.full_name}
                            </span>
                            <span className="text-[10px] text-zinc-400">
                              {u.provider === 'google' ? 'Google 계정' : '일반'}
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* 이메일 */}
                      <td className="py-3.5 px-4 font-medium text-zinc-700">
                        {u.email}
                      </td>

                      {/* 가입일 */}
                      <td className="py-3.5 px-4 text-zinc-500 font-mono text-[11px]">
                        {new Date(u.created_at).toLocaleDateString('ko-KR')}
                      </td>

                      {/* 최근 로그인 */}
                      <td className="py-3.5 px-4 text-zinc-500 font-mono text-[11px]">
                        {u.last_sign_in_at
                          ? new Date(u.last_sign_in_at).toLocaleString('ko-KR')
                          : '-'}
                      </td>

                      {/* 주문 수 */}
                      <td className="py-3.5 px-4 text-center">
                        <span className="font-bold text-zinc-900 px-2 py-0.5 rounded-full bg-zinc-100 border border-zinc-200/80">
                          {u.order_count}건
                        </span>
                      </td>

                      {/* 총 결제금액 */}
                      <td className="py-3.5 px-4 text-right">
                        <span className="font-extrabold text-zinc-950 font-mono">
                          {u.total_spent.toLocaleString()}원
                        </span>
                      </td>

                      {/* 장바구니 담긴 수 */}
                      <td className="py-3.5 px-4 text-center">
                        <span className="font-semibold text-blue-600 bg-blue-50 px-2 py-0.5 rounded-full border border-blue-100">
                          {u.cart_count}개
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* 4. 페이지네이션 (페이지당 20명) */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-zinc-100 bg-zinc-50/50">
            <span className="text-xs text-zinc-500">
              전체 {totalCount}명 중 {(page - 1) * pageSize + 1} -{' '}
              {Math.min(page * pageSize, totalCount)}명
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

      {/* 5. 오른쪽 슬라이드 패널 (회원 상세) */}
      {selectedUserId && (
        <div className="fixed inset-0 z-50 flex justify-end">
          {/* 어두운 배경 오버레이 */}
          <div
            className="absolute inset-0 bg-black/40 backdrop-blur-xs animate-in fade-in duration-200"
            onClick={closePanel}
          />

          {/* 슬라이드 아웃 패널 */}
          <div className="relative w-full max-w-lg h-full bg-white shadow-2xl z-10 overflow-y-auto border-l border-zinc-200 animate-in slide-in-from-right duration-250 flex flex-col">
            
            {/* 패널 상단 헤더 */}
            <div className="p-5 border-b border-zinc-100 flex items-center justify-between sticky top-0 bg-white/95 backdrop-blur-sm z-10">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-blue-600" />
                <h2 className="text-sm font-bold text-zinc-900">회원 상세 정보</h2>
              </div>
              <button
                type="button"
                onClick={closePanel}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-800 hover:bg-zinc-100 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {loadingDetail || !detailData ? (
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-zinc-400">
                <Loader2 className="w-7 h-7 animate-spin text-zinc-500 mb-2" />
                <p className="text-xs">회원 상세 정보를 불러오는 중...</p>
              </div>
            ) : (
              <div className="p-6 space-y-7 flex-1">
                {/* 1) 회원 기본 프로필 카드 */}
                <div className="p-5 rounded-2xl bg-zinc-50 border border-zinc-200/80 space-y-4">
                  <div className="flex items-center gap-4">
                    <div className="relative w-14 h-14 rounded-full overflow-hidden bg-white border border-zinc-200 shadow-xs flex items-center justify-center text-zinc-400 flex-shrink-0">
                      {detailData.user.avatar_url ? (
                        <Image
                          src={detailData.user.avatar_url}
                          alt={detailData.user.full_name}
                          fill
                          sizes="56px"
                          className="object-cover"
                          unoptimized
                        />
                      ) : (
                        <UserIcon className="w-6 h-6 text-zinc-400" />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <h3 className="text-base font-bold text-zinc-900 truncate">
                        {detailData.user.full_name}
                      </h3>
                      <p className="text-xs text-zinc-500 truncate mt-0.5">
                        {detailData.user.email}
                      </p>
                      <span className="inline-block mt-2 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-100 text-blue-700">
                        {detailData.user.provider === 'google' ? 'Google 소셜 로그인' : '이메일 가입'}
                      </span>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-zinc-200/60 grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <span className="text-zinc-400 block text-[11px]">가입일</span>
                      <span className="font-medium text-zinc-800">
                        {new Date(detailData.user.created_at).toLocaleString('ko-KR')}
                      </span>
                    </div>
                    <div>
                      <span className="text-zinc-400 block text-[11px]">최근 로그인</span>
                      <span className="font-medium text-zinc-800">
                        {detailData.user.last_sign_in_at
                          ? new Date(detailData.user.last_sign_in_at).toLocaleString('ko-KR')
                          : '-'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* 2) 주문 내역 목록 (주문번호, 상태 뱃지, 과목 수, 금액, 일시) */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <ShoppingBag className="w-4 h-4 text-zinc-700" />
                      <h4 className="text-xs font-bold text-zinc-900">
                        주문 내역 ({detailData.orders.length})
                      </h4>
                    </div>
                  </div>

                  {detailData.orders.length === 0 ? (
                    <div className="p-6 rounded-2xl bg-zinc-50 border border-zinc-200 text-center text-xs text-zinc-400">
                      주문 내역이 없습니다.
                    </div>
                  ) : (
                    <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                      {detailData.orders.map((o) => {
                        const statusBadge: Record<string, { label: string; cls: string }> = {
                          completed: { label: '주문완료', cls: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
                          cancelled: { label: '취소됨', cls: 'bg-zinc-100 text-zinc-600 border-zinc-200' },
                          pending: { label: '결제대기', cls: 'bg-amber-100 text-amber-800 border-amber-200' },
                          failed: { label: '결제실패', cls: 'bg-rose-100 text-rose-800 border-rose-200' },
                        };
                        const badge = statusBadge[o.status] || {
                          label: o.status,
                          cls: 'bg-zinc-100 text-zinc-600 border-zinc-200',
                        };

                        return (
                          <div
                            key={o.id}
                            className="p-3.5 rounded-2xl bg-zinc-50 border border-zinc-200 space-y-1.5 text-xs"
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-mono font-bold text-zinc-900 bg-white px-2 py-0.5 rounded border border-zinc-200">
                                {o.order_number || o.id}
                              </span>
                              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${badge.cls}`}>
                                {badge.label}
                              </span>
                            </div>

                            <div className="flex items-center justify-between pt-1">
                              <span className="text-zinc-600">
                                총 {o.total_count}과목 · {o.total_credits}학점
                              </span>
                              <span className="font-extrabold text-zinc-950 font-mono text-xs">
                                {o.total_price.toLocaleString()}원
                              </span>
                            </div>

                            <p className="text-[10px] text-zinc-400 pt-0.5">
                              {new Date(o.created_at).toLocaleString('ko-KR')}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* 3) 현재 장바구니 목록 */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <ShoppingCart className="w-4 h-4 text-zinc-700" />
                      <h4 className="text-xs font-bold text-zinc-900">
                        현재 장바구니 목록 ({detailData.cartItems.length})
                      </h4>
                    </div>
                  </div>

                  {detailData.cartItems.length === 0 ? (
                    <div className="p-6 rounded-2xl bg-zinc-50 border border-zinc-200 text-center text-xs text-zinc-400">
                      장바구니가 비어 있습니다.
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                      {detailData.cartItems.map((item) => (
                        <div
                          key={item.id}
                          className="p-3 rounded-2xl bg-zinc-50 border border-zinc-200 text-xs space-y-1"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-zinc-900 truncate">
                              {item.courses?.교과목명 || '교과목'}
                            </span>
                            <span className="text-blue-600 font-semibold flex-shrink-0">
                              {item.courses?.학점 || 0}학점
                            </span>
                          </div>
                          <div className="flex items-center justify-between text-[11px] text-zinc-500">
                            <span>
                              {item.courses?.담당교수 || '미배정'} 교수님 ·{' '}
                              {item.courses?.이수구분 || '교양'}
                            </span>
                            <span className="font-medium text-zinc-800">
                              {(Number(item.courses?.수강가격) || 0).toLocaleString()}원
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
