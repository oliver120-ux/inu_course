'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  Users,
  ShoppingBag,
  BookOpen,
  ShoppingCart,
  ArrowLeft,
  LogOut,
  ShieldCheck,
  ChevronRight,
} from 'lucide-react';

const ADMIN_NAV_ITEMS = [
  { label: '대시보드', href: '/admin', icon: LayoutDashboard },
  { label: '회원 관리', href: '/admin/users', icon: Users },
  { label: '주문 관리', href: '/admin/orders', icon: ShoppingBag },
  { label: '교과목 관리', href: '/admin/courses', icon: BookOpen },
  { label: '장바구니 현황', href: '/admin/carts', icon: ShoppingCart },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [loggingOut, setLoggingOut] = useState(false);

  const handleLogout = async () => {
    try {
      setLoggingOut(true);
      await fetch('/api/admin/logout', { method: 'POST' });
      router.replace('/');
      router.refresh();
    } catch (e) {
      console.error('Logout error:', e);
      router.replace('/');
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-[#f4f4f6] text-zinc-900 font-sans">
      {/* 관리자 전용 왼쪽 사이드바 (메인 사이드바 흑백 다크 디자인 컨셉 유지) */}
      <aside className="w-[280px] h-screen sticky top-0 flex flex-col p-3.5 bg-[#09090b] text-[#f4f4f5] select-none border-r border-[#1e1e24] flex-shrink-0">
        
        {/* 상단 관리자 헤더 */}
        <div className="flex items-center justify-between px-4 py-3 rounded-2xl bg-[#141417] border border-[#23232a] shadow-sm mb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-blue-500/20 border border-blue-500/30 flex items-center justify-center text-blue-400">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div>
              <span className="font-bold text-xs tracking-tight text-zinc-100 block">
                ADMIN CONSOLE
              </span>
              <span className="text-[10px] text-zinc-400">인천대학교 관리자</span>
            </div>
          </div>
          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-300 border border-zinc-700/50">
            v1.0
          </span>
        </div>

        {/* 내비게이션 메뉴 목록 */}
        <div className="flex-1 overflow-y-auto space-y-1.5 py-1">
          <div className="px-3 py-1.5 text-[10px] font-semibold text-zinc-400 uppercase tracking-wider">
            관리자 메뉴
          </div>

          {ADMIN_NAV_ITEMS.map((item) => {
            const isActive =
              item.href === '/admin'
                ? pathname === '/admin'
                : pathname === item.href || pathname.startsWith(item.href + '/');

            const Icon = item.icon;

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-medium transition-all ${
                  isActive
                    ? 'bg-zinc-100 text-zinc-950 font-semibold shadow-sm'
                    : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/50'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Icon
                    className={`w-4 h-4 ${
                      isActive ? 'text-zinc-950' : 'text-zinc-400 group-hover:text-zinc-200'
                    }`}
                  />
                  <span>{item.label}</span>
                </div>
                {isActive && <ChevronRight className="w-3.5 h-3.5 text-zinc-950" />}
              </Link>
            );
          })}
        </div>

        {/* 하단 액션 버튼 영역 */}
        <div className="pt-3 border-t border-[#1e1e24] space-y-2">
          {/* '서비스로 돌아가기' 버튼 */}
          <Link
            href="/"
            className="w-full py-2.5 px-3 rounded-xl bg-[#18181b] hover:bg-[#222226] text-zinc-300 hover:text-zinc-100 text-xs font-medium border border-zinc-800 transition-colors flex items-center justify-center gap-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>서비스로 돌아가기</span>
          </Link>

          {/* '관리자 로그아웃' 버튼 */}
          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="w-full py-2 px-3 rounded-xl hover:bg-rose-950/20 text-rose-400 hover:text-rose-300 text-xs font-medium border border-rose-900/30 hover:border-rose-900/60 transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{loggingOut ? '로그아웃 중...' : '관리자 로그아웃'}</span>
          </button>
        </div>
      </aside>

      {/* 우측 메인 대시보드 및 관리 페이지 영역 */}
      <main className="flex-1 flex flex-col min-w-0 overflow-y-auto">
        {children}
      </main>
    </div>
  );
}
