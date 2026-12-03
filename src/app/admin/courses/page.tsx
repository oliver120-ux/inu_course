'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { COURSE_MENU_DATA } from '@/constants/courseCategories';
import {
  BookOpen,
  Search,
  Filter,
  Plus,
  Edit2,
  Trash2,
  RefreshCw,
  X,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Sparkles,
  Users,
  CreditCard,
  Clock,
  AlertCircle,
} from 'lucide-react';

interface CourseAdminItem {
  순번: number;
  이수구분: string;
  이수영역: string;
  학수번호?: string;
  교과목명: string;
  담당교수?: string;
  강의실?: string;
  '시간표(교시)'?: string;
  수강가격?: number;
  단가?: number;
  학점?: number;
  정원?: number;
  성적평가?: string;
  수업구분?: string;
  apply_count: number;
  is_closed: boolean;
}

export default function AdminCoursesPage() {
  const [courses, setCourses] = useState<CourseAdminItem[]>([]);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [page, setPage] = useState<number>(1);
  const [pageSize] = useState<number>(20);

  // 필터 및 검색
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedArea, setSelectedArea] = useState<string>('all');
  const [search, setSearch] = useState<string>('');
  const [debouncedSearch, setDebouncedSearch] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);

  // 모달 상태: 추가 / 수정 모달
  const [editModalOpen, setEditModalOpen] = useState<boolean>(false);
  const [isEditing, setIsEditing] = useState<boolean>(false); // true: 수정, false: 추가
  const [formCourse, setFormCourse] = useState<Partial<CourseAdminItem>>({});
  const [saving, setSaving] = useState<boolean>(false);

  // 삭제 확인 모달 상태
  const [deleteModalOpen, setDeleteModalOpen] = useState<boolean>(false);
  const [courseToDelete, setCourseToDelete] = useState<CourseAdminItem | null>(null);
  const [deleteErrorMsg, setDeleteErrorMsg] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<boolean>(false);

  // 선택된 이수구분에 따른 유효한 이수영역 옵션 목록
  const availableAreas = useMemo(() => {
    if (selectedCategory === 'all') return [];
    const group = COURSE_MENU_DATA.find((g) => g.category === selectedCategory);
    return group ? group.items.filter((item) => item.label !== '전체보기').map((i) => i.label) : [];
  }, [selectedCategory]);

  // 폼 내부에서 선택된 이수구분에 따른 이수영역 옵션 목록
  const formAvailableAreas = useMemo(() => {
    const group = COURSE_MENU_DATA.find((g) => g.category === formCourse.이수구분);
    return group ? group.items.filter((item) => item.label !== '전체보기').map((i) => i.label) : [];
  }, [formCourse.이수구분]);

  // 검색어 디바운싱
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  // 교과목 목록 로드
  const fetchCourses = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({
        page: String(page),
        pageSize: String(pageSize),
        category: selectedCategory,
        area: selectedArea,
        search: debouncedSearch,
      });

      const res = await fetch(`/api/admin/courses?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setCourses(data.courses || []);
        setTotalCount(data.totalCount || 0);
        setTotalPages(data.totalPages || 1);
      }
    } catch (err) {
      console.error('Failed to fetch courses:', err);
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, selectedCategory, selectedArea, debouncedSearch]);

  useEffect(() => {
    fetchCourses();
  }, [fetchCourses]);

  // 추가 모달 열기
  const handleOpenAdd = () => {
    setIsEditing(false);
    const defaultGroup = COURSE_MENU_DATA[0];
    const defaultArea = defaultGroup.items.find((i) => i.label !== '전체보기')?.label || '과학기술';
    setFormCourse({
      이수구분: defaultGroup.category,
      이수영역: defaultArea,
      교과목명: '',
      담당교수: '',
      강의실: '',
      '시간표(교시)': '월3,4',
      학점: 3,
      정원: 50,
      수강가격: 350000,
      성적평가: '상대평가',
      수업구분: '주간',
    });
    setEditModalOpen(true);
  };

  // 수정 모달 열기
  const handleOpenEdit = (course: CourseAdminItem) => {
    setIsEditing(true);
    setFormCourse({ ...course });
    setEditModalOpen(true);
  };

  // 폼 저장 (추가/수정)
  const handleSaveCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formCourse.교과목명?.trim()) {
      alert('교과목명을 입력해 주세요.');
      return;
    }

    try {
      setSaving(true);
      const method = isEditing ? 'PUT' : 'POST';
      const res = await fetch('/api/admin/courses', {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formCourse),
      });

      const data = await res.json();
      if (res.ok) {
        alert(isEditing ? '교과목 정보가 수정되었습니다.' : '새로운 교과목이 추가되었습니다.');
        setEditModalOpen(false);
        fetchCourses();
      } else {
        alert(data.error || '저장 중 오류가 발생했습니다.');
      }
    } catch (err: any) {
      console.error(err);
      alert('서버 요청 중 오류가 발생했습니다.');
    } finally {
      setSaving(false);
    }
  };

  // 삭제 모달 열기
  const handleOpenDelete = (course: CourseAdminItem) => {
    setCourseToDelete(course);
    setDeleteErrorMsg(null);
    setDeleteModalOpen(true);
  };

  // 삭제 실행
  const handleConfirmDelete = async () => {
    if (!courseToDelete) return;

    try {
      setDeleting(true);
      setDeleteErrorMsg(null);

      const res = await fetch(`/api/admin/courses?id=${courseToDelete.순번}`, {
        method: 'DELETE',
      });

      const data = await res.json();

      if (res.ok) {
        alert('교과목이 삭제되었습니다.');
        setDeleteModalOpen(false);
        setCourseToDelete(null);
        fetchCourses();
      } else {
        // 주문 이력 존재 시 안내 문구 표시
        setDeleteErrorMsg(data.message || data.error || '삭제 처리에 실패했습니다.');
      }
    } catch (err: any) {
      console.error(err);
      setDeleteErrorMsg('서버와 통신하는 중 오류가 발생했습니다.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="p-6 lg:p-8 space-y-6 max-w-7xl">
      {/* 1. 상단 타이틀 & 교과목 추가 버튼 */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-zinc-200">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-zinc-900 flex items-center gap-2">
            <span>교과목 관리</span>
            <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-blue-100 text-blue-700">
              총 {totalCount}개
            </span>
          </h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            개설 강좌 정보, 정원, 수강가격 및 신청 현황을 관리합니다.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {/* 교과목 추가 버튼 */}
          <button
            type="button"
            onClick={handleOpenAdd}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-zinc-900 hover:bg-black text-white text-xs font-semibold shadow-2xs transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>교과목 추가</span>
          </button>

          {/* 새로고침 */}
          <button
            type="button"
            onClick={fetchCourses}
            disabled={loading}
            className="p-2 rounded-xl bg-white border border-zinc-200 text-zinc-600 hover:text-zinc-900 hover:bg-zinc-50 shadow-2xs transition-colors disabled:opacity-50"
            title="새로고침"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* 2. 필터 및 검색 바 */}
      <div className="flex flex-col lg:flex-row items-center justify-between gap-3 p-4 rounded-2xl bg-white border border-zinc-200 shadow-2xs">
        {/* 검색 인풋 (교과목명 / 교수명) */}
        <div className="relative w-full lg:w-80">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="교과목명 또는 교수명 검색..."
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

        {/* 이수구분 & 이수영역 필터 */}
        <div className="flex items-center gap-2 w-full lg:w-auto flex-wrap">
          {/* 이수구분 셀렉트 */}
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-semibold text-zinc-500">이수구분:</span>
            <select
              value={selectedCategory}
              onChange={(e) => {
                setSelectedCategory(e.target.value);
                setSelectedArea('all');
                setPage(1);
              }}
              className="py-1.5 px-3 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-semibold text-zinc-800 focus:outline-none focus:border-zinc-400"
            >
              <option value="all">전체 이수구분</option>
              {COURSE_MENU_DATA.map((group) => (
                <option key={group.id} value={group.category}>
                  {group.category}
                </option>
              ))}
            </select>
          </div>

          {/* 이수영역 셀렉트 (선택된 구분에 종속) */}
          {selectedCategory !== 'all' && (
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-semibold text-zinc-500">이수영역:</span>
              <select
                value={selectedArea}
                onChange={(e) => {
                  setSelectedArea(e.target.value);
                  setPage(1);
                }}
                className="py-1.5 px-3 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-semibold text-zinc-800 focus:outline-none focus:border-zinc-400"
              >
                <option value="all">전체보기</option>
                {availableAreas.map((area) => (
                  <option key={area} value={area}>
                    {area}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </div>

      {/* 3. 교과목 목록 테이블 */}
      <div className="rounded-2xl bg-white border border-zinc-200 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-zinc-50/80 border-b border-zinc-200 text-zinc-500 font-semibold">
                <th className="py-3 px-4">이수구분 / 영역</th>
                <th className="py-3 px-4">교과목명</th>
                <th className="py-3 px-4">담당교수</th>
                <th className="py-3 px-4">시간표</th>
                <th className="py-3 px-4 text-center">학점</th>
                <th className="py-3 px-4 text-center">정원</th>
                <th className="py-3 px-4 text-center">신청 수</th>
                <th className="py-3 px-4 text-right">수강가격</th>
                <th className="py-3 px-4 text-center">관리</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {loading ? (
                <tr>
                  <td colSpan={9} className="py-16 text-center text-zinc-400">
                    <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-zinc-500" />
                    <span>교과목 목록을 불러오고 있습니다...</span>
                  </td>
                </tr>
              ) : courses.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-16 text-center text-zinc-400">
                    등록된 교과목이 없습니다.
                  </td>
                </tr>
              ) : (
                courses.map((c) => {
                  const capacity = Number(c.정원) || 0;
                  const isClosed = c.is_closed;

                  return (
                    <tr key={c.순번} className="hover:bg-zinc-50/80 transition-colors">
                      {/* 이수구분 / 이수영역 */}
                      <td className="py-3.5 px-4">
                        <div className="flex flex-col gap-0.5">
                          <span className="font-semibold text-zinc-900">
                            {c.이수구분}
                          </span>
                          <span className="text-[11px] text-zinc-400">
                            {c.이수영역 || '-'}
                          </span>
                        </div>
                      </td>

                      {/* 교과목명 & 마감 배지 */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-zinc-900">{c.교과목명}</span>
                          {isClosed && (
                            <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-rose-600 text-white flex-shrink-0 animate-pulse">
                              마감
                            </span>
                          )}
                        </div>
                        {c.학수번호 && (
                          <span className="text-[10px] font-mono text-zinc-400 block mt-0.5">
                            {c.학수번호}
                          </span>
                        )}
                      </td>

                      {/* 담당교수 */}
                      <td className="py-3.5 px-4 font-medium text-zinc-700">
                        {c.담당교수 || '미배정'}
                      </td>

                      {/* 시간표 */}
                      <td className="py-3.5 px-4 text-zinc-500 font-mono text-[11px]">
                        {c['시간표(교시)'] || '-'}
                      </td>

                      {/* 학점 */}
                      <td className="py-3.5 px-4 text-center font-bold text-blue-600">
                        {c.학점 || 0}
                      </td>

                      {/* 정원 */}
                      <td className="py-3.5 px-4 text-center font-semibold text-zinc-700">
                        {capacity}명
                      </td>

                      {/* 현재 신청 수 (completed 기준) */}
                      <td className="py-3.5 px-4 text-center">
                        <span
                          className={`font-bold px-2 py-0.5 rounded-full ${
                            isClosed
                              ? 'bg-rose-100 text-rose-800'
                              : 'bg-zinc-100 text-zinc-800'
                          }`}
                        >
                          {c.apply_count}명
                        </span>
                      </td>

                      {/* 수강가격 */}
                      <td className="py-3.5 px-4 text-right font-extrabold text-zinc-950 font-mono">
                        {(Number(c.수강가격) || 0).toLocaleString()}원
                      </td>

                      {/* 액션 (수정 / 삭제) */}
                      <td className="py-3.5 px-4 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(c)}
                            className="p-1.5 rounded-lg border border-zinc-200 bg-white text-zinc-600 hover:text-zinc-900 hover:bg-zinc-50 shadow-2xs transition-colors"
                            title="수정"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenDelete(c)}
                            className="p-1.5 rounded-lg border border-zinc-200 bg-white text-rose-600 hover:text-rose-700 hover:bg-rose-50 shadow-2xs transition-colors"
                            title="삭제"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* 페이지네이션 */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-zinc-100 bg-zinc-50/50">
            <span className="text-xs text-zinc-500">
              전체 {totalCount}개 중 {(page - 1) * pageSize + 1} -{' '}
              {Math.min(page * pageSize, totalCount)}개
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

      {/* 4. 교과목 추가 / 수정 모달 */}
      {editModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="absolute inset-0" onClick={() => setEditModalOpen(false)} />

          <div className="relative w-full max-w-lg bg-white rounded-3xl shadow-2xl border border-zinc-200/90 overflow-hidden z-10 animate-in zoom-in-95 duration-200 text-zinc-900 flex flex-col max-h-[90vh]">
            {/* 상단 모달 헤더 */}
            <div className="px-6 py-4 border-b border-zinc-100 flex items-center justify-between bg-zinc-50/70">
              <div className="flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-blue-600" />
                <h3 className="text-sm font-bold text-zinc-900">
                  {isEditing ? '교과목 정보 수정' : '신규 교과목 등록'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditModalOpen(false)}
                className="p-1.5 rounded-xl text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveCourse} className="p-6 space-y-4 overflow-y-auto flex-1 text-xs">
              {/* 이수구분 & 이수영역 (고정 메뉴 데이터) */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-semibold text-zinc-700">이수구분 *</label>
                  <select
                    value={formCourse.이수구분}
                    onChange={(e) => {
                      const newCat = e.target.value;
                      const g = COURSE_MENU_DATA.find((item) => item.category === newCat);
                      const firstArea = g?.items.find((i) => i.label !== '전체보기')?.label || '과학기술';
                      setFormCourse({
                        ...formCourse,
                        이수구분: newCat,
                        이수영역: firstArea,
                      });
                    }}
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl focus:outline-none focus:border-zinc-400"
                  >
                    {COURSE_MENU_DATA.map((group) => (
                      <option key={group.id} value={group.category}>
                        {group.category}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="font-semibold text-zinc-700">이수영역 *</label>
                  <select
                    value={formCourse.이수영역}
                    onChange={(e) => setFormCourse({ ...formCourse, 이수영역: e.target.value })}
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl focus:outline-none focus:border-zinc-400"
                  >
                    {formAvailableAreas.map((area) => (
                      <option key={area} value={area}>
                        {area}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* 교과목명 */}
              <div className="space-y-1">
                <label className="font-semibold text-zinc-700">교과목명 *</label>
                <input
                  type="text"
                  required
                  value={formCourse.교과목명 || ''}
                  onChange={(e) => setFormCourse({ ...formCourse, 교과목명: e.target.value })}
                  placeholder="예: AI시대의글쓰기이론과실제"
                  className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl focus:outline-none focus:border-zinc-400"
                />
              </div>

              {/* 담당교수 & 시간표 */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-semibold text-zinc-700">담당교수</label>
                  <input
                    type="text"
                    value={formCourse.담당교수 || ''}
                    onChange={(e) => setFormCourse({ ...formCourse, 담당교수: e.target.value })}
                    placeholder="담당교수명"
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl focus:outline-none focus:border-zinc-400"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-semibold text-zinc-700">시간표 (교시)</label>
                  <input
                    type="text"
                    value={formCourse['시간표(교시)'] || ''}
                    onChange={(e) =>
                      setFormCourse({ ...formCourse, '시간표(교시)': e.target.value })
                    }
                    placeholder="예: 월3,4,화3"
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl focus:outline-none focus:border-zinc-400"
                  />
                </div>
              </div>

              {/* 학점 & 정원 */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-semibold text-zinc-700">학점</label>
                  <input
                    type="number"
                    min="1"
                    max="6"
                    value={formCourse.학점 || 3}
                    onChange={(e) => setFormCourse({ ...formCourse, 학점: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl focus:outline-none focus:border-zinc-400"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-semibold text-zinc-700">정원</label>
                  <input
                    type="number"
                    min="1"
                    max="300"
                    value={formCourse.정원 || 50}
                    onChange={(e) => setFormCourse({ ...formCourse, 정원: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl focus:outline-none focus:border-zinc-400"
                  />
                </div>
              </div>

              {/* 수강가격 & 성적평가 */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-semibold text-zinc-700">수강가격 (원)</label>
                  <input
                    type="number"
                    min="0"
                    step="10000"
                    value={formCourse.수강가격 || 350000}
                    onChange={(e) =>
                      setFormCourse({ ...formCourse, 수강가격: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl focus:outline-none focus:border-zinc-400"
                  />
                  <p className="text-[10px] text-zinc-400">
                    * 가격 변경은 기존 완료 주문에 영향을 주지 않습니다.
                  </p>
                </div>

                <div className="space-y-1">
                  <label className="font-semibold text-zinc-700">성적평가</label>
                  <select
                    value={formCourse.성적평가 || '상대평가'}
                    onChange={(e) => setFormCourse({ ...formCourse, 성적평가: e.target.value })}
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl focus:outline-none focus:border-zinc-400"
                  >
                    <option value="상대평가">상대평가</option>
                    <option value="절대평가">절대평가</option>
                    <option value="P/F">P/F (패스/패일)</option>
                  </select>
                </div>
              </div>

              {/* 강의실 */}
              <div className="space-y-1">
                <label className="font-semibold text-zinc-700">강의실</label>
                <input
                  type="text"
                  value={formCourse.강의실 || ''}
                  onChange={(e) => setFormCourse({ ...formCourse, 강의실: e.target.value })}
                  placeholder="예: 7호관 301호"
                  className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl focus:outline-none focus:border-zinc-400"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-4 border-t border-zinc-100">
                <button
                  type="button"
                  onClick={() => setEditModalOpen(false)}
                  disabled={saving}
                  className="px-4 py-2 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-700 font-semibold"
                >
                  취소
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-xl bg-zinc-900 hover:bg-black text-white font-semibold flex items-center gap-1.5 shadow-2xs"
                >
                  {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{isEditing ? '변경사항 저장' : '등록 완료'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 5. 삭제 전 확인 모달 */}
      {deleteModalOpen && courseToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="absolute inset-0" onClick={() => setDeleteModalOpen(false)} />

          <div className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl border border-zinc-200/90 overflow-hidden z-10 animate-in zoom-in-95 duration-200 text-zinc-900 p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center flex-shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-zinc-900">
                  교과목 삭제 확인
                </h3>
                <p className="text-xs text-zinc-500 mt-0.5">
                  &apos;{courseToDelete.교과목명}&apos; 강좌를 삭제하시겠습니까?
                </p>
              </div>
            </div>

            {deleteErrorMsg ? (
              <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs space-y-2">
                <p className="font-bold flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0" />
                  <span>주문 이력 확인 안내</span>
                </p>
                <p className="text-amber-800 leading-relaxed">{deleteErrorMsg}</p>
              </div>
            ) : (
              <p className="text-xs text-zinc-600 leading-relaxed bg-zinc-50 p-3.5 rounded-2xl border border-zinc-200">
                삭제 시 장바구니에 담긴 내역도 함께 정리됩니다. 만약 이미 결제 완료된 학생이 있는 강좌인 경우 주문 무결성을 위해 삭제가 제한됩니다.
              </p>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteModalOpen(false)}
                disabled={deleting}
                className="px-4 py-2 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-700 font-semibold text-xs"
              >
                닫기
              </button>
              {!deleteErrorMsg && (
                <button
                  type="button"
                  onClick={handleConfirmDelete}
                  disabled={deleting}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold text-xs flex items-center gap-1.5 shadow-2xs disabled:opacity-50"
                >
                  {deleting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>삭제 진행</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
