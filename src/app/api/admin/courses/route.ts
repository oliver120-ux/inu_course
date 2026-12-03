import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const category = searchParams.get('category') || 'all'; // all | 심화교양 | 핵심교양 | 기초교양
    const area = searchParams.get('area') || 'all';
    const search = (searchParams.get('search') || '').trim();
    const page = parseInt(searchParams.get('page') || '1', 10);
    const pageSize = parseInt(searchParams.get('pageSize') || '20', 10);

    const supabase = createAdminClient();

    // 1. completed 주문에 속한 order_items 기반으로 현재 신청 수(completed 기준) 계산
    const { data: completedOrders } = await supabase
      .from('orders')
      .select('id')
      .eq('status', 'completed');

    const completedOrderIds = (completedOrders as Array<{ id: string }>)?.map((o) => o.id) || [];

    const applyCountMap: Record<number, number> = {};
    if (completedOrderIds.length > 0) {
      const { data: items } = await supabase
        .from('order_items')
        .select('course_id')
        .in('order_id', completedOrderIds);

      if (items) {
        (items as Array<{ course_id: number | null }>).forEach((item) => {
          if (item.course_id) {
            applyCountMap[item.course_id] = (applyCountMap[item.course_id] || 0) + 1;
          }
        });
      }
    }

    // 2. courses 쿼리 구성
    let query = supabase.from('courses').select('*', { count: 'exact' });

    if (category !== 'all' && category !== '전체' && category !== '전체보기') {
      query = query.eq('이수구분', category);
    }

    if (area !== 'all' && area !== '전체' && area !== '전체보기') {
      query = query.eq('이수영역', area);
    }

    if (search) {
      const q = `%${search}%`;
      query = query.or(`교과목명.ilike.${q},담당교수.ilike.${q}`);
    }

    query = query
      .order('순번', { ascending: true })
      .range((page - 1) * pageSize, page * pageSize - 1);

    const { data: courses, count, error } = await query;

    if (error) {
      console.error('Failed to fetch admin courses:', error);
      return NextResponse.json({ error: '교과목 조회 실패' }, { status: 500 });
    }

    const totalCount = count || 0;
    const totalPages = Math.ceil(totalCount / pageSize) || 1;

    // 현재 신청 수 매핑
    const enrichedCourses = ((courses as any[]) || []).map((c: any) => {
      const applyCount = applyCountMap[Number(c.순번)] || 0;
      const capacity = Number(c.정원) || 0;
      const isClosed = capacity > 0 && applyCount >= capacity;

      return {
        ...c,
        apply_count: applyCount,
        is_closed: isClosed,
      };
    });

    return NextResponse.json({
      courses: enrichedCourses,
      totalCount,
      totalPages,
      page,
      pageSize,
    });
  } catch (err: any) {
    console.error('Admin courses GET error:', err);
    return NextResponse.json(
      { code: 'INTERNAL_ERROR', message: err.message || '교과목 로드 오류' },
      { status: 500 }
    );
  }
}

// =========================================================================
// 교과목 추가 (POST), 수정 (PUT), 삭제 (DELETE)
// =========================================================================

// 교과목 추가
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const supabase = createAdminClient();

    // 순번 자동 계산 (MAX + 1)
    const { data: maxRow } = await supabase
      .from('courses')
      .select('순번')
      .order('순번', { ascending: false })
      .limit(1)
      .single();

    const nextSeq = (maxRow?.순번 || 0) + 1;

    const newCourse = {
      순번: nextSeq,
      이수구분: body.이수구분,
      이수영역: body.이수영역,
      학수번호: body.학수번호 || null,
      교과목명: body.교과목명,
      '교과목명(영문)': body['교과목명(영문)'] || null,
      담당교수: body.담당교수 || '미배정',
      강의실: body.강의실 || '미지정',
      '시간표(교시)': body['시간표(교시)'] || body.시간표 || null,
      '시간표(시간)': body['시간표(시간)'] || null,
      수강가격: Number(body.수강가격) || 0,
      단가: Number(body.단가) || 0,
      학점: Number(body.학점) || 0,
      정원: Number(body.정원) || 50,
      수업구분: body.수업구분 || '주간',
      성적평가: body.성적평가 || '상대평가',
    };

    const { data, error } = await supabase.from('courses').insert(newCourse).select().single();

    if (error) {
      console.error('Insert course error:', error);
      return NextResponse.json({ error: error.message || '교과목 등록 실패' }, { status: 500 });
    }

    return NextResponse.json({ success: true, course: data });
  } catch (err: any) {
    console.error('Admin courses POST error:', err);
    return NextResponse.json({ error: err.message || '서버 오류' }, { status: 500 });
  }
}

// 교과목 수정 (수강가격 변경은 기존 order_items 스냅샷에 영향을 주지 않음)
export async function PUT(req: NextRequest) {
  try {
    const body = await req.json();
    const courseId = body.순번;

    if (!courseId) {
      return NextResponse.json({ error: '순번(courseId)이 필요합니다.' }, { status: 400 });
    }

    const supabase = createAdminClient();

    const updatePayload: Record<string, any> = {
      이수구분: body.이수구분,
      이수영역: body.이수영역,
      교과목명: body.교과목명,
      담당교수: body.담당교수,
      강의실: body.강의실,
      '시간표(교시)': body['시간표(교시)'] || body.시간표,
      학점: Number(body.학점),
      정원: Number(body.정원),
      수강가격: Number(body.수강가격),
      단가: Number(body.단가) || Number(body.수강가격),
      성적평가: body.성적평가,
      수업구분: body.수업구분,
    };

    const { data, error } = await supabase
      .from('courses')
      .update(updatePayload)
      .eq('순번', courseId)
      .select()
      .single();

    if (error) {
      console.error('Update course error:', error);
      return NextResponse.json({ error: error.message || '교과목 수정 실패' }, { status: 500 });
    }

    return NextResponse.json({ success: true, course: data });
  } catch (err: any) {
    console.error('Admin courses PUT error:', err);
    return NextResponse.json({ error: err.message || '서버 오류' }, { status: 500 });
  }
}

// 교과목 삭제 (주문 이력이 있는 경우 삭제 불가 안내)
export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const courseId = searchParams.get('id');

    if (!courseId) {
      return NextResponse.json({ error: 'courseId(순번)가 필요합니다.' }, { status: 400 });
    }

    const supabase = createAdminClient();

    // 1. 주문 이력(order_items)이 존재하는지 확인
    const { count: orderItemsCount } = await supabase
      .from('order_items')
      .select('*', { count: 'exact', head: true })
      .eq('course_id', Number(courseId));

    if (orderItemsCount && orderItemsCount > 0) {
      return NextResponse.json(
        {
          code: 'HAS_ORDER_HISTORY',
          hasOrders: true,
          orderCount: orderItemsCount,
          message: `해당 교과목은 이미 ${orderItemsCount}건의 주문 내역이 존재하여 삭제할 수 없습니다. 교과목명을 '[마감/비활성]'으로 변경하거나 정원을 0으로 조정하여 비활성화해 주세요.`,
        },
        { status: 400 }
      );
    }

    // 2. 장바구니에 담긴 내역이 있다면 장바구니에서 먼저 삭제
    await supabase.from('cart_items').delete().eq('course_id', Number(courseId));

    // 3. 교과목 삭제
    const { error } = await supabase.from('courses').delete().eq('순번', Number(courseId));

    if (error) {
      console.error('Delete course error:', error);
      return NextResponse.json({ error: error.message || '교과목 삭제 실패' }, { status: 500 });
    }

    return NextResponse.json({ success: true, message: '교과목이 성공적으로 삭제되었습니다.' });
  } catch (err: any) {
    console.error('Admin courses DELETE error:', err);
    return NextResponse.json({ error: err.message || '서버 오류' }, { status: 500 });
  }
}
