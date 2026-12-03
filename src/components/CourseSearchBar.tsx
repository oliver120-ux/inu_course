'use client';

import React, { useState } from 'react';
import { Search, SlidersHorizontal, User, BookOpen } from 'lucide-react';
import { COURSE_MENU_DATA } from '@/constants/courseCategories';

interface CourseSearchBarProps {
  onSearch?: (params: {
    category: string;
    area: string;
    searchType: 'courseName' | 'professor';
    keyword: string;
  }) => void;
  initialCategory?: string;
  initialArea?: string;
}

export default function CourseSearchBar({
  onSearch,
  initialCategory = '전체',
  initialArea = '전체',
}: CourseSearchBarProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>(initialCategory);
  const [selectedArea, setSelectedArea] = useState<string>(initialArea);
  const [searchType, setSearchType] = useState<'courseName' | 'professor'>('courseName');
  const [keyword, setKeyword] = useState<string>('');

  // 선택된 이수구분에 해당하는 이수영역 목록 추출
  const availableAreas = React.useMemo(() => {
    if (selectedCategory === '전체' || selectedCategory === '전체보기') {
      const allAreas = new Set<string>();
      COURSE_MENU_DATA.forEach((group) => {
        group.items.forEach((item) => {
          if (item.label !== '전체보기') {
            allAreas.add(item.label);
          }
        });
      });
      return Array.from(allAreas);
    }
    const targetGroup = COURSE_MENU_DATA.find((g) => g.category === selectedCategory);
    return targetGroup ? targetGroup.items.filter((i) => i.label !== '전체보기').map((i) => i.label) : [];
  }, [selectedCategory]);

  const handleTriggerSearch = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (onSearch) {
      onSearch({
        category: selectedCategory,
        area: selectedArea,
        searchType,
        keyword,
      });
    }
  };

  return (
    <form
      onSubmit={handleTriggerSearch}
      className="w-full rounded-2xl bg-white border border-zinc-200/90 shadow-sm p-4 text-zinc-900"
    >
      <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3">
        {/* 1. 이수구분 선택 필터 */}
        <div className="relative min-w-[130px]">
          <select
            value={selectedCategory}
            onChange={(e) => {
              setSelectedCategory(e.target.value);
              setSelectedArea('전체');
            }}
            className="w-full appearance-none rounded-xl bg-zinc-50 border border-zinc-200 px-3 py-2.5 text-xs font-semibold text-zinc-800 focus:outline-none focus:ring-2 focus:ring-zinc-900 focus:bg-white cursor-pointer pr-8"
          >
            <option value="전체">이수구분 전체</option>
            {COURSE_MENU_DATA.map((group) => (
              <option key={group.id} value={group.category}>
                {group.category}
              </option>
            ))}
          </select>
          <div className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400">
            <SlidersHorizontal className="w-3.5 h-3.5" />
          </div>
        </div>

        {/* 2. 이수영역 선택 필터 */}
        <div className="relative min-w-[140px]">
          <select
            value={selectedArea}
            onChange={(e) => setSelectedArea(e.target.value)}
            className="w-full appearance-none rounded-xl bg-zinc-50 border border-zinc-200 px-3 py-2.5 text-xs font-semibold text-zinc-800 focus:outline-none focus:ring-2 focus:ring-zinc-900 focus:bg-white cursor-pointer pr-8"
          >
            <option value="전체">이수영역 전체</option>
            {availableAreas.map((area) => (
              <option key={area} value={area}>
                {area}
              </option>
            ))}
          </select>
          <div className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400">
            <SlidersHorizontal className="w-3.5 h-3.5" />
          </div>
        </div>

        {/* 3. 검색 기준 선택: [교과목명 / 담당교수] */}
        <div className="relative min-w-[125px]">
          <select
            value={searchType}
            onChange={(e) => setSearchType(e.target.value as 'courseName' | 'professor')}
            className="w-full appearance-none rounded-xl bg-zinc-100/80 border border-zinc-200 px-3 py-2.5 text-xs font-bold text-zinc-900 focus:outline-none focus:ring-2 focus:ring-zinc-900 focus:bg-white cursor-pointer pr-8"
          >
            <option value="courseName">교과목명 검색</option>
            <option value="professor">담당교수 검색</option>
          </select>
          <div className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500">
            {searchType === 'professor' ? (
              <User className="w-3.5 h-3.5" />
            ) : (
              <BookOpen className="w-3.5 h-3.5" />
            )}
          </div>
        </div>

        {/* 4. 검색 입력창 (기본: 교과목명 또는 교수명 검색) */}
        <div className="relative flex-1">
          <div className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400">
            <Search className="w-4 h-4" />
          </div>
          <input
            type="text"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder={
              searchType === 'professor'
                ? '교수명을 입력하세요 (예: 윤영규, 송윤진)'
                : '교과목명 일부를 입력하세요 (예: 미학, 정치, 인공지능)'
            }
            className="w-full rounded-xl bg-zinc-50 border border-zinc-200 pl-10 pr-4 py-2.5 text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-zinc-900 focus:bg-white transition-all font-medium"
          />
        </div>

        {/* 5. 검색 실행 버튼 */}
        <button
          type="submit"
          className="rounded-xl bg-zinc-900 hover:bg-black text-white px-5 py-2.5 text-xs font-semibold tracking-tight transition-colors flex items-center justify-center gap-1.5 shrink-0 shadow-sm"
        >
          <Search className="w-3.5 h-3.5" />
          <span>검색</span>
        </button>
      </div>
    </form>
  );
}

