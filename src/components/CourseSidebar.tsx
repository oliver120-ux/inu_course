'use client';

import React, { useState } from 'react';
import { COURSE_MENU_DATA, MenuGroup } from '@/constants/courseCategories';
import {
  Menu,
  ChevronDown,
  Layers,
  BookOpen,
  GraduationCap,
  Sparkles,
  Compass,
  ArrowRight,
} from 'lucide-react';

import AdminPasswordModal from '@/components/AdminPasswordModal';

interface CourseSidebarProps {
  onSelectCategory?: (category: string, area: string) => void;
  selectedCategory?: string;
  selectedArea?: string;
}

const CATEGORY_ICONS: Record<string, React.ReactNode> = {
  핵심교양: <Sparkles className="w-4 h-4 text-amber-400" />,
  심화교양: <Compass className="w-4 h-4 text-emerald-400" />,
  기초교양: <GraduationCap className="w-4 h-4 text-blue-400" />,
};

export default function CourseSidebar({
  onSelectCategory,
  selectedCategory: initialCategory,
  selectedArea: initialArea,
}: CourseSidebarProps) {
  const [isAdminModalOpen, setIsAdminModalOpen] = useState(false);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    advanced: true,
    core: false,
    basic: false,
  });

  const [selectedCat, setSelectedCat] = useState<string>(
    initialCategory || COURSE_MENU_DATA[0].category
  );
  const [selectedSubArea, setSelectedSubArea] = useState<string>(
    initialArea || '전체보기'
  );

  const toggleGroup = (groupId: string) => {
    setOpenGroups((prev) => ({
      ...prev,
      [groupId]: !prev[groupId],
    }));
  };

  const handleItemClick = (category: string, areaLabel: string) => {
    setSelectedCat(category);
    setSelectedSubArea(areaLabel);
    if (onSelectCategory) {
      onSelectCategory(category, areaLabel);
    }
  };

  return (
    <>
      <aside className="w-[300px] h-screen sticky top-0 flex flex-col p-3.5 bg-[#09090b] text-[#f4f4f5] select-none font-sans overflow-hidden border-r border-[#1e1e24]">
        {/* 1. 상단 Menu 헤더 (design_ref1: rounded pill container with title and hamburger) */}
        <div className="flex items-center justify-between px-4 py-3 rounded-2xl bg-[#141417] border border-[#23232a] shadow-sm mb-3">
          <span className="font-medium text-sm tracking-tight text-zinc-100">
            Menu
          </span>
          <button
            type="button"
            aria-label="Menu Toggle"
            className="p-1 rounded-md text-zinc-400 hover:text-zinc-200 transition-colors"
          >
            <Menu className="w-4 h-4" />
          </button>
        </div>

        {/* 2. 상위메뉴 (이수구분) & 하위메뉴 (이수영역) 카드 목록 */}
        <div className="flex-1 overflow-y-auto pr-0.5 space-y-2.5 scrollbar-none">
          {COURSE_MENU_DATA.map((group: MenuGroup) => {
            const isOpen = Boolean(openGroups[group.id]);
            const isGroupActive = selectedCat === group.category;

            return (
              <div
                key={group.id}
                className="rounded-2xl bg-[#141417] border border-[#23232a] overflow-hidden transition-all duration-150"
              >
                {/* 상위 메뉴 카드 버튼 (design_ref1: 라벨, 현재값, 우측 인디케이터/아이콘) */}
                <button
                  type="button"
                  onClick={() => toggleGroup(group.id)}
                  className="w-full flex items-center justify-between p-3.5 text-left hover:bg-white/[0.03] transition-colors"
                >
                  <div className="flex flex-col gap-0.5">
                    <span className="text-[11px] text-zinc-500 font-medium">
                      이수구분
                    </span>
                    <span className="text-sm font-semibold text-zinc-100 tracking-tight">
                      {group.category}
                    </span>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <span className="text-[11px] px-2 py-0.5 rounded-full bg-zinc-800/80 text-zinc-400 border border-zinc-700/40">
                      {group.items.length - 1}개
                    </span>
                    <div
                      className={
                        'text-zinc-500 transition-transform duration-200 ' +
                        (isOpen ? 'rotate-180 text-zinc-200' : '')
                      }
                    >
                      <ChevronDown className="w-4 h-4" />
                    </div>
                  </div>
                </button>

                {/* 하위 메뉴 영역 (이수영역) */}
                {isOpen && (
                  <div className="p-2 pt-1 border-t border-zinc-800/60 bg-[#101013] space-y-1">
                    <div className="px-2.5 py-1 text-[10px] text-zinc-500 font-medium uppercase tracking-wider">
                      이수영역
                    </div>
                    {group.items.map((item) => {
                      const isSelected =
                        isGroupActive && selectedSubArea === item.label;

                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleItemClick(group.category, item.label)}
                          className={
                            'w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition-all ' +
                            (isSelected
                              ? 'bg-zinc-100 text-zinc-950 font-semibold shadow-sm'
                              : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/40')
                          }
                        >
                          <div className="flex items-center gap-2">
                            <span
                              className={
                                'w-1.5 h-1.5 rounded-full ' +
                                (isSelected
                                  ? 'bg-zinc-950'
                                  : item.label === '전체보기'
                                  ? 'bg-zinc-500'
                                  : 'bg-zinc-600')
                              }
                            />
                            <span>{item.label}</span>
                          </div>
                          {isSelected && (
                            <ArrowRight className="w-3.5 h-3.5 text-zinc-950" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* 3. 하단 영역 */}
        <div className="pt-3 border-t border-[#1e1e24] space-y-2">
          {/* 선택 요약 카드 */}
          <div className="p-3 rounded-2xl bg-[#141417] border border-[#23232a] flex items-center justify-between">
            <div className="flex flex-col">
              <span className="text-[10px] text-zinc-500 font-medium">
                선택 항목
              </span>
              <span className="text-xs font-semibold text-zinc-200">
                {selectedCat}
              </span>
            </div>
            <span className="text-xs font-medium text-zinc-400 bg-zinc-800/80 px-2 py-1 rounded-lg border border-zinc-700/50">
              {selectedSubArea}
            </span>
          </div>

          {/* 액션 버튼 */}
          <button
            type="button"
            onClick={() => {
              setSelectedCat('심화교양');
              setSelectedSubArea('전체보기');
              if (onSelectCategory) {
                onSelectCategory('심화교양', '전체보기');
              }
            }}
            className="w-full py-2.5 px-3 rounded-xl bg-[#18181b] hover:bg-[#222226] text-zinc-300 hover:text-zinc-100 text-xs font-medium border border-zinc-800 transition-colors flex items-center justify-center"
          >
            선택 초기화
          </button>

          {/* 관리자 버튼: 작고 흐릿하게 (opacity 40%, 호버 시 80%) 배치 */}
          <div className="pt-1 flex items-center justify-center">
            <button
              type="button"
              onClick={() => setIsAdminModalOpen(true)}
              className="px-2.5 py-1 text-[11px] text-zinc-400 hover:text-zinc-200 opacity-40 hover:opacity-80 transition-all rounded-md hover:bg-zinc-800/50"
            >
              관리자
            </button>
          </div>
        </div>
      </aside>

      {/* 관리자 비밀번호 확인 모달 */}
      <AdminPasswordModal
        isOpen={isAdminModalOpen}
        onClose={() => setIsAdminModalOpen(false)}
        onSuccess={() => {
          // 비밀번호 확인 후 동작
          setIsAdminModalOpen(false);
        }}
      />
    </>
  );
}
