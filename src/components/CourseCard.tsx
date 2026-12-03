'use client';

import React from 'react';
import { Course } from '@/types/course';
import { ShoppingCart, Check, Loader2, ExternalLink, Clock, Users, Award, BookCheck, Coins } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useCart } from '@/contexts/CartContext';

interface CourseCardProps {
  course: Course;
  onDetailClick?: (course: Course) => void;
  onOpenLoginModal?: () => void;
}

export default function CourseCard({
  course,
  onDetailClick,
  onOpenLoginModal,
}: CourseCardProps) {
  const { user } = useAuth();
  const { isInCart, toggleCart, actionLoadingCourseIds } = useCart();

  const inCart = isInCart(course.순번);
  const isLoading = actionLoadingCourseIds.includes(course.순번);

  const handleCartClick = async () => {
    if (!user) {
      if (onOpenLoginModal) {
        onOpenLoginModal();
      }
      return;
    }
    await toggleCart(course);
  };

  // 시간표 포맷 정리 (예: [12-203:수(2)(3)(4)] -> 수(2)(3)(4) 또는 강의실 분리)
  const rawSchedule = course['시간표(교시)'] || course['시간표(시간)'] || '시간 미지정';
  const cleanSchedule = rawSchedule.trim();

  return (
    <div className="flex flex-col justify-between rounded-2xl bg-white border border-zinc-200/90 shadow-sm hover:shadow-md transition-all duration-200 overflow-hidden text-zinc-900 group">
      {/* 1. 상단 메인 정보 영역 (design_ref2.png 스타일) */}
      <div className="p-5 pb-4">
        {/* 상단 레이블 & '자세히' 버튼 */}
        <div className="flex items-start justify-between gap-2 mb-2.5">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-zinc-100 text-zinc-600 border border-zinc-200">
              {course.이수구분}
            </span>
            {course.이수영역 && (
              <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-zinc-100/70 text-zinc-500 border border-zinc-200">
                {course.이수영역}
              </span>
            )}
          </div>

          {/* 오른쪽 상단 '자세히' 버튼 */}
          <button
            type="button"
            onClick={() => onDetailClick && onDetailClick(course)}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-zinc-500 hover:text-zinc-900 px-2 py-1 rounded-lg hover:bg-zinc-100 transition-colors shrink-0"
          >
            <span>자세히</span>
            <ExternalLink className="w-3 h-3" />
          </button>
        </div>

        {/* 대형 타이틀: 교과목명 (design_ref2의 $0.00 타이틀 비율) */}
        <h3 className="text-xl font-bold tracking-tight text-zinc-900 leading-snug line-clamp-1 title={course.교과목명}">
          {course.교과목명}
        </h3>

        {/* 상태/교수 뱃지 (design_ref2의 '● Pending Setup' 스타일) */}
        <div className="inline-flex items-center gap-1.5 mt-2 px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200/70 text-amber-900 text-xs font-medium">
          <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
          <span>담당: {course.담당교수 || '미배정'}</span>
        </div>

        {/* 2. 회색 인셋 박스: 상세 메트릭 (design_ref2의 인셋 리스트 박스 재현) */}
        <div className="mt-4 rounded-xl bg-zinc-50/90 border border-zinc-100 p-3.5 space-y-2 text-xs">
          {/* 시간표 */}
          <div className="flex items-center justify-between text-zinc-600">
            <span className="text-zinc-400 flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-zinc-400" />
              시간표
            </span>
            <span className="font-medium text-zinc-800 text-right truncate max-w-[150px]" title={cleanSchedule}>
              {cleanSchedule}
            </span>
          </div>

          {/* 학점 */}
          <div className="flex items-center justify-between text-zinc-600">
            <span className="text-zinc-400 flex items-center gap-1">
              <Award className="w-3.5 h-3.5 text-zinc-400" />
              학점
            </span>
            <span className="font-semibold text-zinc-900">
              {course.학점 !== undefined ? `${course.학점}학점` : '-'}
            </span>
          </div>

          {/* 정원 */}
          <div className="flex items-center justify-between text-zinc-600">
            <span className="text-zinc-400 flex items-center gap-1">
              <Users className="w-3.5 h-3.5 text-zinc-400" />
              수강정원
            </span>
            <span className="font-medium text-zinc-800">
              {course.정원 !== undefined ? `${course.정원}명` : '-'}
            </span>
          </div>

          {/* 수강가격 */}
          <div className="flex items-center justify-between text-zinc-600">
            <span className="text-zinc-400 flex items-center gap-1">
              <Coins className="w-3.5 h-3.5 text-zinc-400" />
              수강가격
            </span>
            <span className="font-semibold text-zinc-900">
              {course.수강가격 !== undefined && course.수강가격 !== null
                ? `${course.수강가격.toLocaleString()}원`
                : '-'}
            </span>
          </div>

          {/* 성적평가 구분선 및 강조 */}
          <div className="pt-2 border-t border-zinc-200/70 flex items-center justify-between">
            <span className="text-zinc-500 font-medium flex items-center gap-1">
              <BookCheck className="w-3.5 h-3.5 text-zinc-400" />
              성적평가
            </span>
            <span className="font-semibold text-zinc-900">
              {course.성적평가 || '일반평가'}
            </span>
          </div>
        </div>
      </div>


      {/* 3. 카드 하단: '장바구니 담기' / '담김 ✓' 토글 버튼 */}
      <div className="p-4 pt-0">
        <button
          type="button"
          onClick={handleCartClick}
          disabled={isLoading}
          className={`w-full py-2.5 px-3 rounded-xl text-xs font-semibold tracking-tight transition-all duration-150 flex items-center justify-center gap-2 shadow-sm ${
            inCart
              ? 'bg-zinc-100 hover:bg-zinc-200 text-zinc-800 border border-zinc-300'
              : 'bg-zinc-900 hover:bg-black text-white hover:shadow'
          } disabled:opacity-50 disabled:cursor-not-allowed`}
        >
          {isLoading ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>처리 중...</span>
            </>
          ) : inCart ? (
            <>
              <Check className="w-3.5 h-3.5 text-blue-600 stroke-[2.5]" />
              <span className="font-bold">담김 ✓</span>
            </>
          ) : (
            <>
              <ShoppingCart className="w-3.5 h-3.5" />
              <span>장바구니 담기</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
