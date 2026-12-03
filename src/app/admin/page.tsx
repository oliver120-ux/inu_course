'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  Users,
  ShoppingBag,
  CreditCard,
  XCircle,
  Calendar,
  TrendingUp,
  Award,
  RefreshCw,
  Loader2,
  ChevronRight,
  BookOpen,
} from 'lucide-react';

interface StatsData {
  period: string;
  kpi: {
    totalUsers: number;
    totalOrdersCount: number;
    totalRevenue: number;
    cancelledCount: number;
  };
  dailyTrend: Array<{
    date: string;
    count: number;
    amount: number;
  }>;
  categoryCredits: Array<{
    category: string;
    credits: number;
  }>;
  topCourses: Array<{
    rank: number;
    courseName: string;
    professor: string;
    applyCount: number;
    capacity: number;
    rate: number;
  }>;
  recentOrders: Array<{
    id: string;
    order_number: string;
    user_id: string;
    user_email: string;
    user_name: string;
    total_price: number;
    status: string;
    created_at: string;
    approved_at: string | null;
  }>;
}

export default function AdminDashboardPage() {
  const [period, setPeriod] = useState<'today' | '7d' | '30d' | 'all'>('7d');
  const [loading, setLoading] = useState<boolean>(true);
  const [stats, setStats] = useState<StatsData | null>(null);

  const fetchStats = useCallback(async (selectedPeriod: string) => {
    try {
      setLoading(true);
      const res = await fetch(`/api/admin/stats?period=${selectedPeriod}`);
      if (res.ok) {
        const data = await res.json();
        setStats(data);
      }
    } catch (e) {
      console.error('Failed to fetch stats:', e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStats(period);
  }, [period, fetchStats]);

  // 일별 차트 최대치 계산용
  const maxDailyAmount = stats?.dailyTrend?.length
    ? Math.max(...stats.dailyTrend.map((d) => d.amount), 1)
    : 1;
  const maxDailyCount = stats?.dailyTrend?.length
    ? Math.max(...stats.dailyTrend.map((d) => d.count), 1)
    : 1;

  // 카테고리별 학점 차트 최대치
  const maxCategoryCredits = stats?.categoryCredits?.length
    ? Math.max(...stats.categoryCredits.map((c) => c.credits), 1)
    : 1;

  return (
    <div className="p-6 lg:p-8 space-y-8 max-w-7xl">
      {/* 1. 상단 타이틀 & 기간 필터 */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-zinc-200">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-zinc-900">
            관리자 대시보드
          </h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            인천대학교 수강신청 시스템의 전반적인 운영 지표와 현황을 확인합니다.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          {/* 기간 필터 탭 (오늘 / 최근 7일 / 최근 30일 / 전체) */}
          <div className="flex items-center p-1 rounded-xl bg-white border border-zinc-200 shadow-xs">
            {(
              [
                { id: 'today', label: '오늘' },
                { id: '7d', label: '최근 7일' },
                { id: '30d', label: '최근 30일' },
                { id: 'all', label: '전체' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setPeriod(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  period === tab.id
                    ? 'bg-zinc-900 text-white shadow-xs'
                    : 'text-zinc-600 hover:text-zinc-950 hover:bg-zinc-100'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* 새로고침 버튼 */}
          <button
            type="button"
            onClick={() => fetchStats(period)}
            disabled={loading}
            className="p-2 rounded-xl bg-white border border-zinc-200 text-zinc-600 hover:text-zinc-900 hover:bg-zinc-50 shadow-xs transition-colors disabled:opacity-50"
            title="새로고침"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* 2. 상단 KPI 카드 4개 */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* KPI 1: 전체 회원 수 */}
        <div className="p-5 rounded-2xl bg-white border border-zinc-200 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-zinc-500">전체 회원 수</span>
            <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div>
            <div className="text-2xl font-bold tracking-tight text-zinc-900">
              {loading ? (
                <div className="h-7 w-20 bg-zinc-200 rounded animate-pulse" />
              ) : (
                `${stats?.kpi?.totalUsers.toLocaleString()}명`
              )}
            </div>
            <p className="text-[11px] text-zinc-400 mt-1">구글 연동 등록 학생</p>
          </div>
        </div>

        {/* KPI 2: 전체 주문 수 (completed) */}
        <div className="p-5 rounded-2xl bg-white border border-zinc-200 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-zinc-500">완료된 주문 수</span>
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <ShoppingBag className="w-4 h-4" />
            </div>
          </div>
          <div>
            <div className="text-2xl font-bold tracking-tight text-zinc-900">
              {loading ? (
                <div className="h-7 w-20 bg-zinc-200 rounded animate-pulse" />
              ) : (
                `${stats?.kpi?.totalOrdersCount.toLocaleString()}건`
              )}
            </div>
            <p className="text-[11px] text-zinc-400 mt-1">수강신청 결제 완료</p>
          </div>
        </div>

        {/* KPI 3: 총 결제금액 (completed 합계) */}
        <div className="p-5 rounded-2xl bg-white border border-zinc-200 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-zinc-500">총 결제금액</span>
            <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <CreditCard className="w-4 h-4" />
            </div>
          </div>
          <div>
            <div className="text-2xl font-bold tracking-tight text-zinc-900">
              {loading ? (
                <div className="h-7 w-24 bg-zinc-200 rounded animate-pulse" />
              ) : (
                `${(stats?.kpi?.totalRevenue || 0).toLocaleString()}원`
              )}
            </div>
            <p className="text-[11px] text-zinc-400 mt-1">실 결제 확정 누적</p>
          </div>
        </div>

        {/* KPI 4: 취소 건수 (cancelled) */}
        <div className="p-5 rounded-2xl bg-white border border-zinc-200 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-zinc-500">수강 취소 건수</span>
            <div className="w-8 h-8 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
              <XCircle className="w-4 h-4" />
            </div>
          </div>
          <div>
            <div className="text-2xl font-bold tracking-tight text-zinc-900">
              {loading ? (
                <div className="h-7 w-16 bg-zinc-200 rounded animate-pulse" />
              ) : (
                `${stats?.kpi?.cancelledCount.toLocaleString()}건`
              )}
            </div>
            <p className="text-[11px] text-zinc-400 mt-1">환불 및 수강포기 처리</p>
          </div>
        </div>
      </div>

      {/* 3. 차트 섹션: 일별 추이(라인) & 이수구분별 신청 학점(막대) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* 일별 주문 건수 및 결제금액 추이 (2열) */}
        <div className="lg:col-span-2 p-6 rounded-3xl bg-white border border-zinc-200/90 shadow-2xs space-y-5">
          <div className="flex items-center justify-between pb-3 border-b border-zinc-100">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-lg bg-zinc-900 text-white flex items-center justify-center text-xs">
                <TrendingUp className="w-3.5 h-3.5" />
              </div>
              <h2 className="text-sm font-bold text-zinc-900">
                일별 주문 건수 · 결제금액 추이
              </h2>
            </div>
            <div className="flex items-center gap-4 text-xs font-semibold">
              <div className="flex items-center gap-1.5 text-zinc-500">
                <span className="w-2.5 h-2.5 rounded-full bg-blue-600" />
                <span>결제금액</span>
              </div>
              <div className="flex items-center gap-1.5 text-zinc-500">
                <span className="w-2.5 h-2.5 rounded-full bg-zinc-800" />
                <span>주문건수</span>
              </div>
            </div>
          </div>

          {/* 시각화 차트 렌더링 (SVG Line & Bar) */}
          {loading ? (
            <div className="h-60 flex items-center justify-center">
              <Loader2 className="w-6 h-6 text-zinc-400 animate-spin" />
            </div>
          ) : !stats?.dailyTrend?.length ? (
            <div className="h-60 flex items-center justify-center text-xs text-zinc-400">
              해당 기간의 주문 데이터가 없습니다.
            </div>
          ) : (
            <div className="space-y-4">
              <div className="relative h-52 w-full pt-4">
                {/* SVG 차트 */}
                <svg className="w-full h-full overflow-visible" viewBox="0 0 700 180" preserveAspectRatio="none">
                  <defs>
                    <linearGradient id="amountGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#2563eb" stopOpacity="0.25" />
                      <stop offset="100%" stopColor="#2563eb" stopOpacity="0.0" />
                    </linearGradient>
                  </defs>

                  {/* 그리드 가이드 라인 4개 */}
                  {[0, 45, 90, 135].map((y, idx) => (
                    <line
                      key={idx}
                      x1="0"
                      y1={y}
                      x2="700"
                      y2={y}
                      stroke="#e4e4e7"
                      strokeDasharray="4 4"
                      strokeWidth="1"
                    />
                  ))}

                  {/* 결제금액 라인 및 면적 */}
                  {(() => {
                    const points = stats.dailyTrend.map((d, i) => {
                      const x = (i / Math.max(stats.dailyTrend.length - 1, 1)) * 680 + 10;
                      const y = 160 - (d.amount / maxDailyAmount) * 140;
                      return { x, y, data: d };
                    });

                    const pathD = points.reduce(
                      (acc, p, i) => (i === 0 ? `M ${p.x} ${p.y}` : `${acc} L ${p.x} ${p.y}`),
                      ''
                    );

                    const areaD = `${pathD} L ${points[points.length - 1].x} 170 L ${points[0].x} 170 Z`;

                    return (
                      <>
                        <path d={areaD} fill="url(#amountGrad)" />
                        <path d={pathD} fill="none" stroke="#2563eb" strokeWidth="2.5" strokeLinecap="round" />
                        {points.map((p, idx) => (
                          <circle
                            key={idx}
                            cx={p.x}
                            cy={p.y}
                            r="4"
                            className="fill-white stroke-blue-600 hover:r-6 transition-all"
                            strokeWidth="2"
                          />
                        ))}
                      </>
                    );
                  })()}
                </svg>
              </div>

              {/* X축 날짜 라벨 */}
              <div className="flex justify-between items-center text-[10px] text-zinc-400 px-2 font-mono">
                {stats.dailyTrend.map((d, i) => {
                  const showLabel =
                    stats.dailyTrend.length <= 7 ||
                    i === 0 ||
                    i === Math.floor(stats.dailyTrend.length / 2) ||
                    i === stats.dailyTrend.length - 1;
                  return (
                    <span key={d.date} className={showLabel ? '' : 'hidden sm:inline-block'}>
                      {d.date.slice(5)}
                    </span>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* 이수구분별 신청 학점 (1열 막대 차트) */}
        <div className="p-6 rounded-3xl bg-white border border-zinc-200/90 shadow-2xs space-y-5">
          <div className="flex items-center justify-between pb-3 border-b border-zinc-100">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-lg bg-zinc-900 text-white flex items-center justify-center text-xs">
                <Award className="w-3.5 h-3.5" />
              </div>
              <h2 className="text-sm font-bold text-zinc-900">
                이수구분별 신청 학점
              </h2>
            </div>
            <span className="text-[11px] text-zinc-400">완료 주문 기준</span>
          </div>

          {loading ? (
            <div className="h-60 flex items-center justify-center">
              <Loader2 className="w-6 h-6 text-zinc-400 animate-spin" />
            </div>
          ) : (
            <div className="space-y-4 pt-2">
              {stats?.categoryCredits?.map((cat) => {
                const percent = maxCategoryCredits > 0 ? (cat.credits / maxCategoryCredits) * 100 : 0;
                const colors: Record<string, string> = {
                  기초교양: 'bg-blue-500',
                  핵심교양: 'bg-amber-500',
                  심화교양: 'bg-emerald-500',
                  기타: 'bg-zinc-500',
                };
                const barColor = colors[cat.category] || 'bg-zinc-700';

                return (
                  <div key={cat.category} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span className="text-zinc-700">{cat.category}</span>
                      <span className="text-zinc-950 font-bold">{cat.credits}학점</span>
                    </div>
                    <div className="w-full h-3 rounded-full bg-zinc-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${barColor}`}
                        style={{ width: `${Math.max(percent, 4)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* 4. 하단 그리드: 인기 교과목 TOP 10 & 최근 주문 5건 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* 인기 교과목 TOP 10 */}
        <div className="p-6 rounded-3xl bg-white border border-zinc-200/90 shadow-2xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-zinc-100">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-lg bg-zinc-900 text-white flex items-center justify-center text-xs">
                <BookOpen className="w-3.5 h-3.5" />
              </div>
              <h2 className="text-sm font-bold text-zinc-900">
                인기 교과목 TOP 10
              </h2>
            </div>
            <span className="text-[11px] text-zinc-400 font-medium">신청 수 / 정원 대비율</span>
          </div>

          {loading ? (
            <div className="h-64 flex items-center justify-center">
              <Loader2 className="w-6 h-6 text-zinc-400 animate-spin" />
            </div>
          ) : !stats?.topCourses?.length ? (
            <div className="h-64 flex items-center justify-center text-xs text-zinc-400">
              신청된 교과목 내역이 없습니다.
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
              {stats.topCourses.map((item) => (
                <div
                  key={item.rank}
                  className="p-3 rounded-2xl bg-zinc-50 border border-zinc-200/70 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-6 h-6 rounded-lg flex items-center justify-center font-bold text-xs flex-shrink-0 ${
                        item.rank <= 3
                          ? 'bg-zinc-900 text-white'
                          : 'bg-zinc-200 text-zinc-700'
                      }`}
                    >
                      {item.rank}
                    </span>
                    <div className="min-w-0">
                      <p className="font-bold text-zinc-900 truncate" title={item.courseName}>
                        {item.courseName}
                      </p>
                      <p className="text-[11px] text-zinc-400 mt-0.5">
                        {item.professor} 교수님
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 flex-shrink-0 text-right">
                    <div>
                      <span className="font-bold text-zinc-950 block">
                        {item.applyCount}명 신청
                      </span>
                      <span className="text-[10px] text-zinc-400">
                        정원 {item.capacity}명
                      </span>
                    </div>
                    <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-blue-100 text-blue-800">
                      {item.rate}%
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 최근 주문 5건 목록 */}
        <div className="p-6 rounded-3xl bg-white border border-zinc-200/90 shadow-2xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-zinc-100">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-lg bg-zinc-900 text-white flex items-center justify-center text-xs">
                <ShoppingBag className="w-3.5 h-3.5" />
              </div>
              <h2 className="text-sm font-bold text-zinc-900">
                최근 주문 5건
              </h2>
            </div>
            <span className="text-[11px] text-zinc-400 font-medium">실시간 접수 목록</span>
          </div>

          {loading ? (
            <div className="h-64 flex items-center justify-center">
              <Loader2 className="w-6 h-6 text-zinc-400 animate-spin" />
            </div>
          ) : !stats?.recentOrders?.length ? (
            <div className="h-64 flex items-center justify-center text-xs text-zinc-400">
              주문 내역이 없습니다.
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
              {stats.recentOrders.map((order) => {
                const statusBadge: Record<string, { label: string; cls: string }> = {
                  completed: { label: '주문완료', cls: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
                  cancelled: { label: '취소됨', cls: 'bg-zinc-100 text-zinc-600 border-zinc-200' },
                  pending: { label: '결제대기', cls: 'bg-amber-100 text-amber-800 border-amber-200' },
                  failed: { label: '결제실패', cls: 'bg-rose-100 text-rose-800 border-rose-200' },
                };
                const badge = statusBadge[order.status] || {
                  label: order.status,
                  cls: 'bg-zinc-100 text-zinc-600 border-zinc-200',
                };

                return (
                  <div
                    key={order.id}
                    className="p-3.5 rounded-2xl bg-zinc-50 border border-zinc-200/70 space-y-1.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-mono text-[11px] font-bold text-zinc-900 bg-white px-2 py-0.5 rounded border border-zinc-200 flex-shrink-0">
                          {order.order_number}
                        </span>
                        <span className="text-zinc-600 truncate font-medium" title={order.user_email}>
                          {order.user_email}
                        </span>
                      </div>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${badge.cls} flex-shrink-0`}>
                        {badge.label}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-zinc-400 pt-0.5">
                      <span>{new Date(order.created_at).toLocaleString('ko-KR')}</span>
                      <span className="font-bold text-zinc-950 text-xs">
                        {order.total_price.toLocaleString()}원
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

      </div>
    </div>
  );
}
