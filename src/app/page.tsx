'use client';

import React, { useState, useEffect } from 'react';
import CourseSidebar from '@/components/CourseSidebar';
import CourseSearchBar from '@/components/CourseSearchBar';
import CourseCard from '@/components/CourseCard';
import CourseDetailModal from '@/components/CourseDetailModal';
import LoginModal from '@/components/LoginModal';
import CartModal from '@/components/CartModal';
import OrderModal from '@/components/OrderModal';
import { useAuth } from '@/contexts/AuthContext';
import { useCart } from '@/contexts/CartContext';
import { Course } from '@/types/course';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import {
  Sparkles,
  Compass,
  GraduationCap,
  RefreshCw,
  Plus,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  BookOpen,
  LogIn,
  LogOut,
  User as UserIcon,
  ShoppingCart,
  ClipboardList,
} from 'lucide-react';

interface FeaturedCoursesState {
  basic: Course[];
  core: Course[];
  advanced: Course[];
}

export default function Home() {
  const router = useRouter();
  const { user, signOut, loading: authLoading } = useAuth();
  const [selectedCategory, setSelectedCategory] = useState<string>('심화교양');
  const [selectedArea, setSelectedArea] = useState<string>('전체보기');

  // 홈 화면 추천 과목 상태
  const [coursesData, setCoursesData] = useState<FeaturedCoursesState>({
    basic: [],
    core: [],
    advanced: [],
  });
  const [loadingFeatured, setLoadingFeatured] = useState<boolean>(true);

  // 전체 목록 / 상세 영역 보기 상태 ('featured' | 'list')
  const [viewMode, setViewMode] = useState<'featured' | 'list'>('featured');
  const [listCategory, setListCategory] = useState<string>('');
  const [listArea, setListArea] = useState<string>('');
  const [listCourses, setListCourses] = useState<Course[]>([]);
  const [listTotalCount, setListTotalCount] = useState<number>(0);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [loadingList, setLoadingList] = useState<boolean>(false);

  // 모달 상태
  const [selectedCourseForDetail, setSelectedCourseForDetail] = useState<Course | null>(null);
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [isLoginModalOpen, setIsLoginModalOpen] = useState<boolean>(false);
  const [isCartOpen, setIsCartOpen] = useState<boolean>(false);
  const [isOrderOpen, setIsOrderOpen] = useState<boolean>(false);
  // 장바구니 전역 상태
  const {
    cartItems,
    cartCount,
    totalCredits,
    totalPrice,
    removeFromCart,
    clearCart,
  } = useCart();

  // 1. 추천 과목 데이터 로드
  const fetchFeaturedCourses = async () => {
    try {
      setLoadingFeatured(true);
      const res = await fetch('/api/courses/featured');
      if (res.ok) {
        const data = await res.json();
        setCoursesData(data);
      }
    } catch (err) {
      console.error('Failed to load featured courses:', err);
    } finally {
      setLoadingFeatured(false);
    }
  };

  useEffect(() => {
    fetchFeaturedCourses();
  }, []);

  // 2. 전체 목록 데이터 로드 (페이지네이션: 4개씩 6줄 = 24개, 키워드/교수명 검색 지원)
  const [searchKeyword, setSearchKeyword] = useState<string>('');
  const [searchType, setSearchType] = useState<'courseName' | 'professor'>('courseName');

  const fetchCourseList = async (
    category: string,
    area: string,
    page: number,
    keywordParam: string = searchKeyword,
    searchTypeParam: 'courseName' | 'professor' = searchType
  ) => {
    try {
      setLoadingList(true);
      const params = new URLSearchParams();
      if (category && category !== '전체' && category !== '전체보기') {
        params.set('category', category);
      }
      if (area && area !== '전체' && area !== '전체보기') {
        params.set('area', area);
      }
      if (keywordParam) {
        params.set('keyword', keywordParam);
        params.set('searchType', searchTypeParam);
      }
      params.set('page', String(page));
      params.set('pageSize', '24'); // 4개씩 6줄 = 24개

      const res = await fetch(`/api/courses?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setListCourses(data.courses || []);
        setListTotalCount(data.totalCount || 0);
        setCurrentPage(data.page || 1);
        setTotalPages(data.totalPages || 1);
      }
    } catch (err) {
      console.error('Failed to load course list:', err);
    } finally {
      setLoadingList(false);
    }
  };

  // '+' 버튼 또는 영역 전체보기 클릭 핸들러
  const handleOpenList = (category: string, area: string = '') => {
    setListCategory(category);
    setListArea(area);
    setSearchKeyword('');
    setCurrentPage(1);
    setViewMode('list');
    fetchCourseList(category, area, 1, '', searchType);
  };

  // 검색창 검색 실행 핸들러
  const handleSearch = (params: {
    category: string;
    area: string;
    searchType: 'courseName' | 'professor';
    keyword: string;
  }) => {
    setListCategory(params.category);
    setListArea(params.area);
    setSearchType(params.searchType);
    setSearchKeyword(params.keyword);
    setCurrentPage(1);
    setViewMode('list');
    fetchCourseList(params.category, params.area, 1, params.keyword, params.searchType);
  };

  // 왼쪽 메뉴에서 이수영역 선택 시 핸들러
  const handleSelectCategory = (category: string, area: string) => {
    setSelectedCategory(category);
    setSelectedArea(area);
    // 왼쪽 메뉴에서 선택 시 해당 영역 목록 화면으로 즉시 전환
    handleOpenList(category, area === '전체보기' ? '' : area);
  };

  // 페이지 이동 핸들러
  const handlePageChange = (newPage: number) => {
    if (newPage < 1 || newPage > totalPages || newPage === currentPage) return;
    setCurrentPage(newPage);
    fetchCourseList(listCategory, listArea, newPage, searchKeyword, searchType);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };


  const handleDetail = (course: Course) => {
    setSelectedCourseForDetail(course);
    setIsModalOpen(true);
  };

  return (
    <div className="flex min-h-screen bg-[#f4f4f6] text-zinc-900 font-sans">
      {/* 1. 좌측 사이드바 메뉴 */}
      <CourseSidebar
        selectedCategory={selectedCategory}
        selectedArea={selectedArea}
        onSelectCategory={handleSelectCategory}
      />

      {/* 2. 우측 메인 컨텐츠 영역 */}
      <main className="flex-1 flex flex-col p-6 lg:p-8 bg-[#f4f4f6] overflow-y-auto">
        {/* 상단 검색바 배치 */}
        <div className="mb-6 max-w-7xl">
          <div className="flex items-center justify-between mb-3 px-1">
            <div>
              <h1 className="text-xl font-bold tracking-tight text-zinc-900">
                인천대학교 교과목 조회 시스템
              </h1>
              <p className="text-xs text-zinc-500 mt-0.5">
                원하는 교과목명을 검색하거나 카테고리별로 확인하세요.
              </p>
            </div>

            <div className="flex items-center gap-2">
              {viewMode === 'featured' ? (
                <button
                  type="button"
                  onClick={fetchFeaturedCourses}
                  disabled={loadingFeatured}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-zinc-200 text-xs font-semibold text-zinc-700 hover:text-zinc-950 hover:bg-zinc-50 transition-colors shadow-sm disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingFeatured ? 'animate-spin' : ''}`} />
                  <span>추천 과목 새로고침</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setViewMode('featured')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-zinc-900 hover:bg-black text-white text-xs font-semibold transition-colors shadow-sm"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>메인 화면으로 돌아가기</span>
                </button>
              )}

              {/* 상단 '장바구니' 링크 왼쪽: '주문내역' 링크 */}
              <button
                type="button"
                onClick={() => {
                  if (!user) {
                    setIsLoginModalOpen(true);
                  } else {
                    router.push('/orders');
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-zinc-200 text-xs font-semibold text-zinc-700 hover:text-zinc-950 hover:bg-zinc-50 transition-colors shadow-sm"
              >
                <ClipboardList className="w-3.5 h-3.5 text-zinc-600" />
                <span>주문내역</span>
              </button>

              {/* 로그인 링크/프로필 왼쪽 옆: '장바구니' 링크/버튼 */}
              <button
                type="button"
                onClick={() => {
                  if (!user) {
                    setIsLoginModalOpen(true);
                  } else {
                    setIsCartOpen(true);
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-zinc-200 text-xs font-semibold text-zinc-700 hover:text-zinc-950 hover:bg-zinc-50 transition-colors shadow-sm"
              >
                <div className="relative">
                  <ShoppingCart className="w-3.5 h-3.5 text-zinc-600" />
                  {cartCount > 0 && (
                    <span className="absolute -top-1.5 -right-2 w-3.5 h-3.5 rounded-full bg-blue-600 text-[9px] font-bold text-white flex items-center justify-center leading-none">
                      {cartCount}
                    </span>
                  )}
                </div>
                <span>장바구니</span>
                {cartCount > 0 && (
                  <span className="text-[11px] font-bold text-blue-600 ml-0.5">
                    ({cartCount})
                  </span>
                )}
              </button>

              {/* 오른쪽 상단: 로그인 버튼 또는 사용자 프로필 팝오버 */}
              {authLoading ? (
                <div className="w-8 h-8 rounded-full bg-zinc-200 animate-pulse" />
              ) : user ? (
                <div className="relative group">
                  {/* 프로필 사진 / 아바타 버튼 */}
                  <button
                    type="button"
                    className="flex items-center gap-2 p-1 pl-2 pr-3 rounded-full bg-white border border-zinc-200 hover:border-zinc-300 shadow-sm transition-all text-left"
                  >
                    <div className="relative w-7 h-7 rounded-full overflow-hidden bg-blue-100 flex items-center justify-center border border-zinc-200 text-blue-700 font-bold text-xs flex-shrink-0">
                      {user.user_metadata?.avatar_url || user.user_metadata?.picture ? (
                        <Image
                          src={user.user_metadata.avatar_url || user.user_metadata.picture}
                          alt="사용자 프로필"
                          fill
                          sizes="28px"
                          className="object-cover"
                          referrerPolicy="no-referrer"
                          unoptimized
                        />
                      ) : (
                        <UserIcon className="w-4 h-4 text-blue-600" />
                      )}
                    </div>
                    <span className="text-xs font-semibold text-zinc-800 max-w-[90px] truncate hidden sm:inline-block">
                      {user.user_metadata?.full_name ||
                        user.user_metadata?.name ||
                        user.email?.split('@')[0] ||
                        '사용자'}
                    </span>
                  </button>

                  {/* 호버 시 나타나는 팝오버 메뉴 */}
                  <div className="absolute right-0 top-full pt-1.5 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-150 z-50">
                    <div className="w-56 p-3 rounded-2xl bg-white border border-zinc-200 shadow-xl text-zinc-900 space-y-2">
                      <div className="flex items-center gap-2.5 px-1 py-1 border-b border-zinc-100 pb-2">
                        <div className="relative w-8 h-8 rounded-full overflow-hidden bg-blue-50 border border-zinc-200 flex items-center justify-center text-xs font-bold text-blue-600 flex-shrink-0">
                          {user.user_metadata?.avatar_url || user.user_metadata?.picture ? (
                            <Image
                              src={user.user_metadata.avatar_url || user.user_metadata.picture}
                              alt="사용자 프로필"
                              fill
                              sizes="32px"
                              className="object-cover"
                              referrerPolicy="no-referrer"
                              unoptimized
                            />
                          ) : (
                            <UserIcon className="w-4 h-4 text-blue-600" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-bold text-zinc-900 truncate">
                            {user.user_metadata?.full_name || user.user_metadata?.name || '사용자'}
                          </p>
                          <p className="text-[11px] text-zinc-400 truncate">
                            {user.email}
                          </p>
                        </div>
                      </div>

                      {/* 사용자 프로필 팝오버 안: '주문내역' 메뉴 */}
                      <button
                        type="button"
                        onClick={() => router.push('/orders')}
                        className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-zinc-700 hover:text-zinc-950 hover:bg-zinc-100 transition-colors"
                      >
                        <ClipboardList className="w-4 h-4 text-zinc-500" />
                        <span>주문내역</span>
                      </button>

                      {/* Signout 버튼 */}
                      <button
                        type="button"
                        onClick={() => signOut()}
                        className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-rose-600 hover:text-rose-700 hover:bg-rose-50 transition-colors"
                      >
                        <LogOut className="w-4 h-4" />
                        <span>Sign out (로그아웃)</span>
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setIsLoginModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm hover:shadow transition-all"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>로그인</span>
                </button>
              )}
            </div>
          </div>

          <CourseSearchBar onSearch={handleSearch} />
        </div>

        {/* --- VIEW MODE 1: 전체 목록 보기 (24개씩 4열 6행 + 페이지네이션) --- */}
        {viewMode === 'list' ? (
          <div className="max-w-7xl space-y-6 pb-16">
            {/* 목록 헤더 & 필터 정보 */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-white border border-zinc-200/90 shadow-sm">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-zinc-900 flex items-center justify-center text-white">
                  <BookOpen className="w-4 h-4" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-base font-bold text-zinc-900">
                      {listCategory || '전체'} {listArea && listArea !== '전체' ? `· ${listArea}` : ''}
                    </span>
                    {searchKeyword && (
                      <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-amber-50 text-amber-900 border border-amber-200">
                        {searchType === 'professor' ? '교수명' : '과목명'}: &quot;{searchKeyword}&quot;
                      </span>
                    )}
                    <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-zinc-100 text-zinc-700 border border-zinc-200">
                      검색결과: 총 {listTotalCount}개 과목
                    </span>
                  </div>
                  <p className="text-[11px] text-zinc-500 mt-0.5">

                    한 페이지에 24개(4열 × 6줄)의 교과목이 나열됩니다.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setViewMode('featured')}
                className="text-xs font-medium text-zinc-500 hover:text-zinc-900 flex items-center gap-1 px-3 py-1.5 rounded-lg hover:bg-zinc-100 transition-colors self-start sm:self-auto"
              >
                <span>전체 추천 화면 보기</span>
              </button>
            </div>

            {/* 교과목 카드 그리드 (4개씩 6줄 = 24개) */}
            {loadingList ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {[...Array(24)].map((_, i) => (
                  <div key={i} className="h-64 rounded-2xl bg-white border border-zinc-200 animate-pulse p-5" />
                ))}
              </div>
            ) : listCourses.length === 0 ? (
              <div className="py-20 text-center rounded-2xl bg-white border border-zinc-200">
                <p className="text-sm font-semibold text-zinc-600">개설된 교과목이 없습니다.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {listCourses.map((course) => (
                  <CourseCard
                    key={`list-${course.순번}`}
                    course={course}
                    onDetailClick={handleDetail}
                    onOpenLoginModal={() => setIsLoginModalOpen(true)}
                  />
                ))}
              </div>
            )}

            {/* 하단 페이지네이션 바 (4열 6줄 = 24개 기준) */}
            {totalPages > 1 && (
              <div className="flex items-center justify-center gap-1.5 pt-6 pb-4">
                {/* 첫 페이지로 */}
                <button
                  type="button"
                  onClick={() => handlePageChange(1)}
                  disabled={currentPage === 1 || loadingList}
                  className="p-2 rounded-xl bg-white border border-zinc-200 text-zinc-600 hover:text-zinc-900 hover:bg-zinc-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors shadow-sm"
                  aria-label="First page"
                >
                  <ChevronsLeft className="w-4 h-4" />
                </button>

                {/* 이전 페이지 */}
                <button
                  type="button"
                  onClick={() => handlePageChange(currentPage - 1)}
                  disabled={currentPage === 1 || loadingList}
                  className="p-2 rounded-xl bg-white border border-zinc-200 text-zinc-600 hover:text-zinc-900 hover:bg-zinc-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors shadow-sm"
                  aria-label="Previous page"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>

                {/* 페이지 번호 리스트 */}
                <div className="flex items-center gap-1 mx-2">
                  {Array.from({ length: totalPages }, (_, i) => i + 1)
                    .filter((p) => Math.abs(p - currentPage) <= 3 || p === 1 || p === totalPages)
                    .map((p, idx, arr) => {
                      const prev = arr[idx - 1];
                      const isGap = prev && p - prev > 1;
                      const isCurrent = p === currentPage;

                      return (
                        <React.Fragment key={p}>
                          {isGap && <span className="px-1 text-zinc-400 text-xs">...</span>}
                          <button
                            type="button"
                            onClick={() => handlePageChange(p)}
                            disabled={loadingList}
                            className={`min-w-[36px] h-9 px-2 rounded-xl text-xs font-semibold transition-all ${
                              isCurrent
                                ? 'bg-zinc-900 text-white shadow-sm'
                                : 'bg-white border border-zinc-200 text-zinc-700 hover:bg-zinc-50 hover:text-zinc-950'
                            }`}
                          >
                            {p}
                          </button>
                        </React.Fragment>
                      );
                    })}
                </div>

                {/* 다음 페이지 */}
                <button
                  type="button"
                  onClick={() => handlePageChange(currentPage + 1)}
                  disabled={currentPage === totalPages || loadingList}
                  className="p-2 rounded-xl bg-white border border-zinc-200 text-zinc-600 hover:text-zinc-900 hover:bg-zinc-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors shadow-sm"
                  aria-label="Next page"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>

                {/* 마지막 페이지로 */}
                <button
                  type="button"
                  onClick={() => handlePageChange(totalPages)}
                  disabled={currentPage === totalPages || loadingList}
                  className="p-2 rounded-xl bg-white border border-zinc-200 text-zinc-600 hover:text-zinc-900 hover:bg-zinc-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors shadow-sm"
                  aria-label="Last page"
                >
                  <ChevronsRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        ) : (
          /* --- VIEW MODE 2: 메인 화면 (학문의 기초 -> 핵심교양 -> 심화교양 랜덤 추천 + '+' 링크) --- */
          <div className="space-y-10 max-w-7xl pb-16">
            {/* 섹션 1: 학문의 기초 (기초교양) */}
            <section>
              <div className="flex items-center justify-between mb-4 px-1">
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded-lg bg-blue-500/10 flex items-center justify-center text-blue-600">
                    <GraduationCap className="w-4 h-4" />
                  </div>
                  <h2 className="text-base font-bold tracking-tight text-zinc-900">
                    학문의 기초
                  </h2>
                  {/* '+' 기호 링크: 해당 영역 교과목 모두 나열 */}
                  <button
                    type="button"
                    onClick={() => handleOpenList('기초교양')}
                    className="inline-flex items-center justify-center w-6 h-6 rounded-lg bg-zinc-200/80 hover:bg-zinc-900 text-zinc-700 hover:text-white transition-all shadow-xs"
                    title="학문의 기초 전체 교과목 보기"
                    aria-label="학문의 기초 전체보기"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                  <span className="text-xs font-medium text-zinc-400">
                    (기초교양 · 8과목 랜덤 추천)
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => handleOpenList('기초교양')}
                  className="text-xs font-semibold text-blue-600 hover:text-blue-800 hover:underline flex items-center gap-1"
                >
                  <span>전체보기</span>
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>

              {loadingFeatured ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {[...Array(8)].map((_, i) => (
                    <div key={i} className="h-64 rounded-2xl bg-white border border-zinc-200 animate-pulse p-5" />
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {coursesData.basic.map((course) => (
                    <CourseCard
                      key={`basic-${course.순번}`}
                      course={course}
                      onDetailClick={handleDetail}
                      onOpenLoginModal={() => setIsLoginModalOpen(true)}
                    />
                  ))}
                </div>
              )}
            </section>

            {/* 섹션 2: 핵심교양 */}
            <section>
              <div className="flex items-center justify-between mb-4 px-1">
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded-lg bg-amber-500/10 flex items-center justify-center text-amber-600">
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <h2 className="text-base font-bold tracking-tight text-zinc-900">
                    핵심교양
                  </h2>
                  {/* '+' 기호 링크 */}
                  <button
                    type="button"
                    onClick={() => handleOpenList('핵심교양')}
                    className="inline-flex items-center justify-center w-6 h-6 rounded-lg bg-zinc-200/80 hover:bg-zinc-900 text-zinc-700 hover:text-white transition-all shadow-xs"
                    title="핵심교양 전체 교과목 보기"
                    aria-label="핵심교양 전체보기"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                  <span className="text-xs font-medium text-zinc-400">
                    (핵심교양 · 8과목 랜덤 추천)
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => handleOpenList('핵심교양')}
                  className="text-xs font-semibold text-amber-600 hover:text-amber-800 hover:underline flex items-center gap-1"
                >
                  <span>전체보기</span>
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>

              {loadingFeatured ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {[...Array(8)].map((_, i) => (
                    <div key={i} className="h-64 rounded-2xl bg-white border border-zinc-200 animate-pulse p-5" />
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {coursesData.core.map((course) => (
                    <CourseCard
                      key={`core-${course.순번}`}
                      course={course}
                      onDetailClick={handleDetail}
                      onOpenLoginModal={() => setIsLoginModalOpen(true)}
                    />
                  ))}
                </div>
              )}
            </section>

            {/* 섹션 3: 심화교양 */}
            <section>
              <div className="flex items-center justify-between mb-4 px-1">
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded-lg bg-emerald-500/10 flex items-center justify-center text-emerald-600">
                    <Compass className="w-4 h-4" />
                  </div>
                  <h2 className="text-base font-bold tracking-tight text-zinc-900">
                    심화교양
                  </h2>
                  {/* '+' 기호 링크 */}
                  <button
                    type="button"
                    onClick={() => handleOpenList('심화교양')}
                    className="inline-flex items-center justify-center w-6 h-6 rounded-lg bg-zinc-200/80 hover:bg-zinc-900 text-zinc-700 hover:text-white transition-all shadow-xs"
                    title="심화교양 전체 교과목 보기"
                    aria-label="심화교양 전체보기"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                  <span className="text-xs font-medium text-zinc-400">
                    (심화교양 · 8과목 랜덤 추천)
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => handleOpenList('심화교양')}
                  className="text-xs font-semibold text-emerald-600 hover:text-emerald-800 hover:underline flex items-center gap-1"
                >
                  <span>전체보기</span>
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>

              {loadingFeatured ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {[...Array(8)].map((_, i) => (
                    <div key={i} className="h-64 rounded-2xl bg-white border border-zinc-200 animate-pulse p-5" />
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {coursesData.advanced.map((course) => (
                    <CourseCard
                      key={`adv-${course.순번}`}
                      course={course}
                      onDetailClick={handleDetail}
                      onOpenLoginModal={() => setIsLoginModalOpen(true)}
                    />
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </main>

      {/* 3. 교과목 상세 정보 팝업 모달 */}
      <CourseDetailModal
        course={selectedCourseForDetail}
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onOpenLoginModal={() => setIsLoginModalOpen(true)}
      />

      {/* 4. 로그인 팝업 모달 */}
      <LoginModal
        isOpen={isLoginModalOpen}
        onClose={() => setIsLoginModalOpen(false)}
      />

      {/* 5. 장바구니 팝업 모달 */}
      <CartModal
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        cartItems={cartItems}
        totalCredits={totalCredits}
        totalPrice={totalPrice}
        onRemoveItem={removeFromCart}
        onClearCart={clearCart}
        onDetailClick={(course) => {
          setSelectedCourseForDetail(course);
          setIsModalOpen(true);
        }}
        onOpenOrder={() => {
          setIsCartOpen(false);
          setIsOrderOpen(true);
        }}
      />

      {/* 6. 주문 확인 및 완료 팝업 모달 */}
      <OrderModal
        isOpen={isOrderOpen}
        onClose={() => setIsOrderOpen(false)}
        cartItems={cartItems}
        totalCredits={totalCredits}
        totalPrice={totalPrice}
        onOrderSuccess={() => {
          // 장바구니가 갱신되어 비워짐
        }}
        onViewOrderHistory={() => {
          setIsOrderOpen(false);
          router.push('/orders');
        }}
      />
    </div>
  );
}