import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const category = searchParams.get('category'); // 이수구분
    const area = searchParams.get('area'); // 이수영역
    const searchType = searchParams.get('searchType') || 'courseName'; // 'courseName' | 'professor'
    const keyword = searchParams.get('keyword')?.trim() || '';
    const page = parseInt(searchParams.get('page') || '1', 10);
    const pageSize = parseInt(searchParams.get('pageSize') || '24', 10); // 4개씩 6줄 = 24개

    const supabase = createAdminClient();

    let query = supabase
      .from('courses')
      .select('*', { count: 'exact' });

    if (category && category !== '전체' && category !== '전체보기') {
      query = query.eq('이수구분', category);
    }

    if (area && area !== '전체' && area !== '전체보기') {
      query = query.eq('이수영역', area);
    }

    // 키워드 부분 일치 검색 (ilike)
    if (keyword) {
      if (searchType === 'professor') {
        query = query.ilike('담당교수', `%${keyword}%`);
      } else {
        query = query.ilike('교과목명', `%${keyword}%`);
      }
    }

    // 기본 정렬: 순번 순
    const fromIndex = (page - 1) * pageSize;
    const toIndex = fromIndex + pageSize - 1;

    const { data, count, error } = await query
      .order('순번', { ascending: true })
      .range(fromIndex, toIndex);

    if (error) {
      console.error('Courses API error:', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      courses: data || [],
      totalCount: count || 0,
      page,
      pageSize,
      totalPages: count ? Math.ceil(count / pageSize) : 0,
    });
  } catch (err: any) {
    console.error('Server error in /api/courses:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
