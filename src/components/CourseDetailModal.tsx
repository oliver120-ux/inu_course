'use client';

import React from 'react';
import { Course } from '@/types/course';
import { X, BookOpen, Clock, Users, Award, Coins, GraduationCap, Building, Globe, CheckCircle2, ShoppingCart, Check, Loader2 } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useCart } from '@/contexts/CartContext';

interface CourseDetailModalProps {
  course: Course | null;
  isOpen: boolean;
  onClose: () => void;
  onOpenLoginModal?: () => void;
  hideCartButton?: boolean;
}

export default function CourseDetailModal({
  course,
  isOpen,
  onClose,
  onOpenLoginModal,
  hideCartButton = false,
}: CourseDetailModalProps) {
  const { user } = useAuth();
  const { isInCart, toggleCart, actionLoadingCourseIds } = useCart();

  if (!isOpen || !course) return null;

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

  // 이수구분부터 원어강의까지 순서대로 배치할 필드 목록
  const detailFields: { label: string; value: React.ReactNode; icon?: React.ReactNode }[] = [
    { label: '이수구분', value: course.이수구분, icon: <GraduationCap className="w-3.5 h-3.5 text-zinc-400" /> },
    { label: '이수영역', value: course.이수영역 || '-', icon: <BookOpen className="w-3.5 h-3.5 text-zinc-400" /> },
    { label: '학수번호', value: course.학수번호 || '-', icon: <CheckCircle2 className="w-3.5 h-3.5 text-zinc-400" /> },
    { label: '교과목명', value: course.교과목명 },
    { label: '교과목명(영문)', value: course['교과목명(영문)'] || '-' },
    { label: '담당교수', value: course.담당교수 || '미배정', icon: <Users className="w-3.5 h-3.5 text-zinc-400" /> },
    { label: '강의실', value: course.강의실 || '미지정', icon: <Building className="w-3.5 h-3.5 text-zinc-400" /> },
    { label: '시간표(교시)', value: course['시간표(교시)'] || '-', icon: <Clock className="w-3.5 h-3.5 text-zinc-400" /> },
    { label: '시간표(시간)', value: course['시간표(시간)'] || '-' },
    { label: '교시유형', value: course.교시유형 || '-' },
    {
      label: '수강가격',
      value: course.수강가격 !== undefined && course.수강가격 !== null ? `${course.수강가격.toLocaleString()}원` : '-',
      icon: <Coins className="w-3.5 h-3.5 text-zinc-400" />,
    },
    {
      label: '단가',
      value: course.단가 !== undefined && course.단가 !== null ? `${course.단가.toLocaleString()}원` : '-',
    },
    {
      label: '학점',
      value: course.학점 !== undefined ? `${course.학점}학점` : '-',
      icon: <Award className="w-3.5 h-3.5 text-zinc-400" />,
    },
    { label: '시수', value: course.시수 !== undefined ? `${course.시수}시간` : '-' },
    { label: '이론', value: course.이론 !== undefined ? `${course.이론}시간` : '-' },
    { label: '실습', value: course.실습 !== undefined ? `${course.실습}시간` : '-' },
    {
      label: '정원',
      value: course.정원 !== undefined ? `${course.정원}명` : '-',
      icon: <Users className="w-3.5 h-3.5 text-zinc-400" />,
    },
    { label: '수업구분', value: course.수업구분 || '-' },
    { label: '수업유형', value: course.수업유형 || '-' },
    { label: '성적평가', value: course.성적평가 || '일반평가' },
    {
      label: '원어강의',
      value: course.원어강의 === 'Y' ? '원어강의 (Y)' : '일반한국어 (N)',
      icon: <Globe className="w-3.5 h-3.5 text-zinc-400" />,
    },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
      {/* 배경 클릭 닫기 */}
      <div className="absolute inset-0" onClick={onClose} />

      {/* 모달 윈도우 (design_ref1/ref2의 둥근 모서리와 다크/클린 카드 스타일) */}
      <div className="relative w-full max-w-2xl max-h-[90vh] bg-white rounded-3xl shadow-2xl border border-zinc-200 overflow-hidden flex flex-col z-10 animate-in zoom-in-95 duration-200 text-zinc-900">
        {/* 모달 헤더 */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-zinc-100 bg-zinc-50/50">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-zinc-900 text-white">
              {course.이수구분}
            </span>
            {course.이수영역 && (
              <span className="text-xs font-medium px-2.5 py-1 rounded-lg bg-zinc-200/80 text-zinc-700">
                {course.이수영역}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full text-zinc-400 hover:text-zinc-700 hover:bg-zinc-200/60 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 모달 본문 (스크롤 가능) */}
        <div className="flex-1 overflow-y-auto px-6 py-6 space-y-6">
          {/* 교과목 타이틀 */}
          <div>
            <h2 className="text-2xl font-extrabold tracking-tight text-zinc-900 leading-tight">
              {course.교과목명}
            </h2>
            {course['교과목명(영문)'] && (
              <p className="text-xs text-zinc-500 font-mono mt-1 uppercase tracking-wide">
                {course['교과목명(영문)']}
              </p>
            )}
          </div>

          {/* 21개 필드 상세 그리드 테이블 */}
          <div className="rounded-2xl border border-zinc-200/80 bg-zinc-50/60 overflow-hidden divide-y divide-zinc-200/60">
            {detailFields.map((field, idx) => (
              <div
                key={idx}
                className="grid grid-cols-3 sm:grid-cols-4 px-4 py-3 text-xs items-center hover:bg-white/80 transition-colors"
              >
                <div className="col-span-1 font-semibold text-zinc-500 flex items-center gap-1.5">
                  {field.icon}
                  <span>{field.label}</span>
                </div>
                <div className="col-span-2 sm:col-span-3 font-medium text-zinc-900 break-words">
                  {field.value}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* 모달 하단 액션 버튼 */}
        <div className="px-6 py-4 border-t border-zinc-100 bg-zinc-50/50 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl border border-zinc-200 text-xs font-semibold text-zinc-700 hover:bg-zinc-100 transition-colors"
          >
            닫기
          </button>
          {!hideCartButton && (
            <button
              type="button"
              onClick={handleCartClick}
              disabled={isLoading}
              className={`px-5 py-2.5 rounded-xl text-xs font-semibold tracking-tight transition-all shadow-sm flex items-center gap-1.5 ${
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
          )}
        </div>
      </div>
    </div>
  );
}
