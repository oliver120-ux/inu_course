import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';

interface CartItemWithCourse {
  id: string;
  user_id: string;
  course_id: number;
  added_at: string;
  courses: {
    순번: number;
    교과목명: string;
    담당교수: string | null;
    이수구분: string | null;
    이수영역: string | null;
    학점: number | null;
    수강가격: number | null;
    정원: number | null;
  } | null;
}

interface UserRow {
  id: string;
  email: string;
  full_name: string | null;
}

export async function GET() {
  try {
    const supabase = createAdminClient();

    // 1. 전체 장바구니 항목 조회 (courses 조인)
    const { data: rawCartItems, error: cartError } = await supabase
      .from('cart_items')
      .select(`
        id,
        user_id,
        course_id,
        added_at,
        courses (
          순번,
          교과목명,
          담당교수,
          이수구분,
          이수영역,
          학점,
          수강가격,
          정원
        )
      `)
      .order('added_at', { ascending: false });

    if (cartError) {
      console.error('Failed to fetch cart_items:', cartError);
      return NextResponse.json({ error: '장바구니 조회 실패' }, { status: 500 });
    }

    const cartItems = (rawCartItems as unknown as CartItemWithCourse[]) || [];

    // 2. 사용자 정보 매핑
    const userIds = Array.from(new Set(cartItems.map((c) => c.user_id).filter(Boolean)));
    let userMap: Record<string, { email: string; full_name: string }> = {};

    if (userIds.length > 0) {
      const { data: usersData } = await supabase
        .from('users')
        .select('id, email, full_name')
        .in('id', userIds);

      if (usersData) {
        (usersData as UserRow[]).forEach((u) => {
          userMap[u.id] = { email: u.email, full_name: u.full_name || '사용자' };
        });
      }
    }

    // 3. completed 주문의 order_items 데이터 조회 (전환 수 계산용)
    const { data: completedOrders } = await supabase
      .from('orders')
      .select('id')
      .eq('status', 'completed');

    const completedOrderIds = (completedOrders as Array<{ id: string }>)?.map((o) => o.id) || [];

    const orderCountMap: Record<number, number> = {};
    if (completedOrderIds.length > 0) {
      const { data: items } = await supabase
        .from('order_items')
        .select('course_id')
        .in('order_id', completedOrderIds);

      if (items) {
        (items as Array<{ course_id: number | null }>).forEach((item) => {
          if (item.course_id) {
            orderCountMap[item.course_id] = (orderCountMap[item.course_id] || 0) + 1;
          }
        });
      }
    }

    // 4. [섹션 1] 많이 담긴 교과목 TOP 20 (담긴 수, 실제 결제 전환 수, 전환율)
    const courseCartStatsMap: Record<
      number,
      {
        courseId: number;
        courseName: string;
        professor: string;
        category: string;
        area: string;
        price: number;
        cartCount: number;
      }
    > = {};

    cartItems.forEach((item) => {
      const cid = Number(item.course_id);
      if (!courseCartStatsMap[cid]) {
        courseCartStatsMap[cid] = {
          courseId: cid,
          courseName: item.courses?.교과목명 || '교과목',
          professor: item.courses?.담당교수 || '미배정',
          category: item.courses?.이수구분 || '교양',
          area: item.courses?.이수영역 || '-',
          price: Number(item.courses?.수강가격) || 0,
          cartCount: 0,
        };
      }
      courseCartStatsMap[cid].cartCount += 1;
    });

    const topCartsList = Object.values(courseCartStatsMap)
      .sort((a, b) => b.cartCount - a.cartCount)
      .slice(0, 20)
      .map((item, idx) => {
        const orderCount = orderCountMap[item.courseId] || 0;
        // 전환율: (실제 결제 전환 수 / 담긴 수) * 100
        const rate = item.cartCount > 0 ? Math.round((orderCount / item.cartCount) * 100) : 0;

        return {
          rank: idx + 1,
          ...item,
          orderCount,
          conversionRate: rate,
        };
      });

    // 5. [섹션 2] 장바구니에 담겨 있지만 결제하지 않은 교과목 목록 (결제 전환 수가 0인 과목)
    const unpurchasedCourses = Object.values(courseCartStatsMap)
      .filter((item) => (orderCountMap[item.courseId] || 0) === 0)
      .sort((a, b) => b.cartCount - a.cartCount)
      .map((item, idx) => ({
        rank: idx + 1,
        ...item,
        orderCount: 0,
        conversionRate: 0,
      }));

    // 6. [섹션 3] 사용자별 장바구니 목록 (이메일, 담긴 과목 수, 합계 금액, 마지막 담은 시각)
    const userCartMap: Record<
      string,
      {
        userId: string;
        userEmail: string;
        userName: string;
        count: number;
        totalAmount: number;
        lastAddedAt: string;
        items: Array<{
          courseName: string;
          professor: string;
          price: number;
          addedAt: string;
        }>;
      }
    > = {};

    cartItems.forEach((item) => {
      const uid = item.user_id;
      if (!userCartMap[uid]) {
        userCartMap[uid] = {
          userId: uid,
          userEmail: userMap[uid]?.email || '알 수 없음',
          userName: userMap[uid]?.full_name || '사용자',
          count: 0,
          totalAmount: 0,
          lastAddedAt: item.added_at,
          items: [],
        };
      }

      userCartMap[uid].count += 1;
      userCartMap[uid].totalAmount += Number(item.courses?.수강가격) || 0;

      // 마지막 담은 시각 갱신
      if (new Date(item.added_at) > new Date(userCartMap[uid].lastAddedAt)) {
        userCartMap[uid].lastAddedAt = item.added_at;
      }

      userCartMap[uid].items.push({
        courseName: item.courses?.교과목명 || '교과목',
        professor: item.courses?.담당교수 || '미배정',
        price: Number(item.courses?.수강가격) || 0,
        addedAt: item.added_at,
      });
    });

    const userCarts = Object.values(userCartMap).sort(
      (a, b) => new Date(b.lastAddedAt).getTime() - new Date(a.lastAddedAt).getTime()
    );

    // 7. 7일 초과 방치된 장바구니 항목 개수 카운트
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
    const staleItemsCount = cartItems.filter((c) => c.added_at < sevenDaysAgo).length;

    return NextResponse.json({
      totalCartItemsCount: cartItems.length,
      staleItemsCount,
      topCarts: topCartsList,
      unpurchasedCourses,
      userCarts,
    });
  } catch (err: any) {
    console.error('Admin carts GET error:', err);
    return NextResponse.json(
      { code: 'INTERNAL_ERROR', message: err.message || '장바구니 현황 조회 실패' },
      { status: 500 }
    );
  }
}

// =========================================================================
// 7일 넘게 방치된 장바구니 항목 일괄 삭제 (POST)
// =========================================================================
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const { action } = body;

    if (action !== 'cleanupStale') {
      return NextResponse.json({ error: '유효하지 않은 요청입니다.' }, { status: 400 });
    }

    const supabase = createAdminClient();
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();

    // 1. 7일 초과 항목 조회
    const { data: staleItems, error: findError } = await supabase
      .from('cart_items')
      .select('id')
      .lt('added_at', sevenDaysAgo);

    if (findError) {
      console.error('Find stale carts error:', findError);
      return NextResponse.json({ error: '방치 장바구니 조회 실패' }, { status: 500 });
    }

    const count = staleItems ? staleItems.length : 0;
    if (count === 0) {
      return NextResponse.json({
        success: true,
        count: 0,
        message: '7일이 경과한 방치 장바구니 항목이 없습니다.',
      });
    }

    const idsToDelete = (staleItems as Array<{ id: string }>).map((i) => i.id);

    // 2. 일괄 삭제
    const { error: deleteError } = await supabase
      .from('cart_items')
      .delete()
      .in('id', idsToDelete);

    if (deleteError) {
      console.error('Delete stale carts error:', deleteError);
      return NextResponse.json({ error: '방치 장바구니 삭제 실패' }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      count,
      message: `${count}개의 7일 이상 방치된 장바구니 항목이 성공적으로 삭제되었습니다.`,
    });
  } catch (err: any) {
    console.error('Admin carts POST error:', err);
    return NextResponse.json({ error: err.message || '서버 오류' }, { status: 500 });
  }
}
