'use client';

import React from 'react';
import Image from 'next/image';
import { X, ShieldCheck } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';

interface LoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

export default function LoginModal({ isOpen, onClose }: LoginModalProps) {
  const { signInWithGoogle } = useAuth();

  if (!isOpen) return null;

  const handleGoogleLogin = async () => {
    try {
      await signInWithGoogle();
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
      {/* 배경 클릭 시 닫기 */}
      <div className="absolute inset-0" onClick={onClose} />

      {/* 모달 창 */}
      <div className="relative w-full max-w-sm bg-white rounded-3xl shadow-2xl border border-zinc-200/80 overflow-hidden z-10 animate-in zoom-in-95 duration-200 text-zinc-900 flex flex-col items-center">
        {/* 상단 닫기 버튼 */}
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 z-20 p-2 rounded-full text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 transition-colors"
          aria-label="닫기"
        >
          <X className="w-5 h-5" />
        </button>

        {/* 상단 마스코트 캐릭터 영역 */}
        <div className="w-full bg-gradient-to-b from-blue-50/80 via-blue-50/40 to-white pt-8 pb-4 flex flex-col items-center border-b border-zinc-100">
          <div className="relative w-36 h-36 rounded-full overflow-hidden shadow-md ring-4 ring-white bg-white flex items-center justify-center p-2">
            <Image
              src="/Mascot.jpg"
              alt="인천대학교 마스코트"
              fill
              sizes="144px"
              className="object-contain p-2"
              priority
              unoptimized
            />
          </div>
          <span className="mt-3 px-2.5 py-0.5 text-[11px] font-semibold text-blue-700 bg-blue-100/70 rounded-full">
            INU COURSES
          </span>
        </div>

        {/* 본문 안내 및 Google 로그인 버튼 */}
        <div className="w-full px-7 py-6 text-center">
          <h3 className="text-xl font-bold tracking-tight text-zinc-900 mb-1.5">
            인천대학교 교과목 조회
          </h3>
          <p className="text-xs text-zinc-500 leading-relaxed mb-7">
            구글 계정으로 간편하게 로그인하고<br />
            나만의 맞춤 시간표와 장바구니를 확인하세요.
          </p>

          {/* Google 단일 로그인 버튼 */}
          <button
            type="button"
            onClick={handleGoogleLogin}
            className="w-full flex items-center justify-center gap-3 py-3 px-4 rounded-2xl bg-white border border-zinc-200 hover:border-zinc-300 hover:bg-zinc-50 text-zinc-800 text-sm font-semibold shadow-sm hover:shadow transition-all group"
          >
            {/* Google 공식 컬러 SVG 아이콘 */}
            <svg className="w-5 h-5 flex-shrink-0" viewBox="0 0 24 24">
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
              />
            </svg>
            <span className="group-hover:text-zinc-950">Google 계정으로 로그인</span>
          </button>

          {/* 보안 / 안내 문구 */}
          <div className="mt-6 flex items-center justify-center gap-1.5 text-[11px] text-zinc-400">
            <ShieldCheck className="w-3.5 h-3.5 text-zinc-400" />
            <span>별도의 회원가입 없이 계정 연동으로 시작합니다</span>
          </div>
        </div>

        {/* 하단 닫기 */}
        <div className="w-full py-3 bg-zinc-50/70 border-t border-zinc-100 text-center">
          <button
            type="button"
            onClick={onClose}
            className="text-xs font-medium text-zinc-500 hover:text-zinc-800 transition-colors"
          >
            다음에 하기
          </button>
        </div>
      </div>
    </div>
  );
}
