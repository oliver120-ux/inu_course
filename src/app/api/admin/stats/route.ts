import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';

interface OrderRow {
  id: string;
  order_number: string | null;
  user_id: string;
  total_count: number;
  total_credits: number;
  total_price: number;
  status: string;
  created_at: string;
  approved_at: string | null;
  cancelled_at: string | null;
}

interface OrderItemRow {
  id: string;
  order_id: string;
  course_id: number | null;
  교과목명: string;
  담당교수: string | null;
  이수구분: string | null;
  학점: number | null;
  수강가격: number | null;
}

interface UserRow {
  id: string;
  email: string;
  full_name: string;
}

interface CourseCapacityRow {
  순번: number;
  정원: number | null;
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const period = searchParams.get('period') || '7d'; // 'today' | '7d' | '30d' | 'all'

    const supabase = createAdminClient();

    // 1. 기간 필터 기준 날짜 계산 (KST 기준)
    const now = new Date();
    let startDate: Date | null = null;

    if (period === 'today') {
      const kstOffset = 9 * 60 * 60 * 1000;
      const kstNow = new Date(now.getTime() + kstOffset);
      kstNow.setUTCHours(0, 0, 0, 0);
      startDate = new Date(kstNow.getTime() - kstOffset);
    } else if (period === '7d') {
      startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    } else if (period === '30d') {
      startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    } else {
      startDate = null; // 'all'
    }

    // 2. 전체 회원 수 (public.users)
    const { count: totalUsersCount, error: userError } = await supabase
      .from('users')
      .select('*', { count: 'exact', head: true });

    if (userError) {
      console.warn('Failed to count users from public.users:', userError);
    }

    // 3. 주문 데이터 조회
    let ordersQuery = supabase
      .from('orders')
      .select('id, order_number, user_id, total_count, total_credits, total_price, status, created_at, approved_at, cancelled_at')
      .order('created_at', { ascending: false });

    if (startDate) {
      ordersQuery = ordersQuery.gte('created_at', startDate.toISOString());
    }

    const { data: orders, error: ordersError } = await ordersQuery;

    if (ordersError) {
      console.error('Failed to fetch orders:', ordersError);
      return NextResponse.json({ error: 'Failed to fetch orders' }, { status: 500 });
    }

    const allOrders: OrderRow[] = (orders as OrderRow[]) || [];

    // KPI 카드 4개 계산
    const totalUsers = totalUsersCount || 0;

    const completedOrders = allOrders.filter((o: OrderRow) => o.status === 'completed');
    const totalOrdersCount = completedOrders.length;

    const totalRevenue = completedOrders.reduce(
      (acc: number, o: OrderRow) => acc + (Number(o.total_price) || 0),
      0
    );

    const cancelledOrders = allOrders.filter((o: OrderRow) => o.status === 'cancelled');
    const cancelledCount = cancelledOrders.length;

    // 4. 최근 주문 5건 (사용자 정보 포함)
    const recentOrdersSlice = allOrders.slice(0, 5);
    const userIds = Array.from(
      new Set(recentOrdersSlice.map((o: OrderRow) => o.user_id).filter(Boolean))
    );

    let userMap: Record<string, { email: string; full_name: string }> = {};
    if (userIds.length > 0) {
      const { data: usersData } = await supabase
        .from('users')
        .select('id, email, full_name')
        .in('id', userIds);

      if (usersData) {
        (usersData as UserRow[]).forEach((u: UserRow) => {
          userMap[u.id] = { email: u.email, full_name: u.full_name };
        });
      }
    }

    const recentOrders = recentOrdersSlice.map((o: OrderRow) => ({
      id: o.id,
      order_number: o.order_number || o.id,
      user_id: o.user_id,
      user_email: userMap[o.user_id]?.email || '알 수 없음',
      user_name: userMap[o.user_id]?.full_name || '사용자',
      total_price: o.total_price || 0,
      status: o.status,
      created_at: o.created_at,
      approved_at: o.approved_at,
    }));

    // 5. order_items 기반 데이터 조회 (인기 교과목 TOP 10, 이수구분별 신청 학점)
    const completedOrderIds = completedOrders.map((o: OrderRow) => o.id);

    let orderItems: OrderItemRow[] = [];
    if (completedOrderIds.length > 0) {
      const { data: itemsData, error: itemsError } = await supabase
        .from('order_items')
        .select('id, order_id, course_id, 교과목명, 담당교수, 이수구분, 학점, 수강가격')
        .in('order_id', completedOrderIds);

      if (!itemsError && itemsData) {
        orderItems = itemsData as OrderItemRow[];
      }
    }

    // 6. 일별 주문 건수 & 결제금액 추이
    const dailyMap: Record<string, { date: string; count: number; amount: number }> = {};

    const dayCount = period === 'today' ? 1 : period === '7d' ? 7 : period === '30d' ? 30 : 14;
    for (let i = dayCount - 1; i >= 0; i--) {
      const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
      const dateStr = d.toISOString().split('T')[0];
      dailyMap[dateStr] = { date: dateStr, count: 0, amount: 0 };
    }

    completedOrders.forEach((o: OrderRow) => {
      const dateStr = (o.approved_at || o.created_at || '').split('T')[0];
      if (dateStr) {
        if (!dailyMap[dateStr]) {
          dailyMap[dateStr] = { date: dateStr, count: 0, amount: 0 };
        }
        dailyMap[dateStr].count += 1;
        dailyMap[dateStr].amount += Number(o.total_price) || 0;
      }
    });

    const dailyTrend = Object.values(dailyMap).sort((a, b) => a.date.localeCompare(b.date));

    // 7. 이수구분별 신청 학점
    const creditsByCategoryMap: Record<string, number> = {
      기초교양: 0,
      핵심교양: 0,
      심화교양: 0,
      기타: 0,
    };

    orderItems.forEach((item: OrderItemRow) => {
      const cat = item.이수구분 || '기타';
      const credits = Number(item.학점) || 0;
      if (creditsByCategoryMap[cat] !== undefined) {
        creditsByCategoryMap[cat] += credits;
      } else {
        creditsByCategoryMap['기타'] += credits;
      }
    });

    const categoryCredits = Object.entries(creditsByCategoryMap).map(([category, credits]) => ({
      category,
      credits,
    }));

    // 8. 인기 교과목 TOP 10
    const courseStatsMap: Record<
      string,
      {
        courseId: number | null;
        courseName: string;
        professor: string;
        applyCount: number;
      }
    > = {};

    orderItems.forEach((item: OrderItemRow) => {
      const key = `${item.교과목명}_${item.담당교수 || '미배정'}`;
      if (!courseStatsMap[key]) {
        courseStatsMap[key] = {
          courseId: item.course_id,
          courseName: item.교과목명,
          professor: item.담당교수 || '미배정',
          applyCount: 0,
        };
      }
      courseStatsMap[key].applyCount += 1;
    });

    const topList = Object.values(courseStatsMap)
      .sort((a, b) => b.applyCount - a.applyCount)
      .slice(0, 10);

    const courseIds = topList.map((t) => t.courseId).filter(Boolean) as number[];
    let capacityMap: Record<number, number> = {};

    if (courseIds.length > 0) {
      const { data: coursesCapacity } = await supabase
        .from('courses')
        .select('순번, 정원')
        .in('순번', courseIds);

      if (coursesCapacity) {
        (coursesCapacity as CourseCapacityRow[]).forEach((c: CourseCapacityRow) => {
          capacityMap[Number(c.순번)] = Number(c.정원) || 50;
        });
      }
    }

    const topCourses = topList.map((item, index) => {
      const capacity = (item.courseId && capacityMap[item.courseId]) || 50;
      const rate = capacity > 0 ? Math.min(100, Math.round((item.applyCount / capacity) * 100)) : 0;

      return {
        rank: index + 1,
        courseName: item.courseName,
        professor: item.professor,
        applyCount: item.applyCount,
        capacity,
        rate,
      };
    });

    return NextResponse.json({
      period,
      kpi: {
        totalUsers,
        totalOrdersCount,
        totalRevenue,
        cancelledCount,
      },
      dailyTrend,
      categoryCredits,
      topCourses,
      recentOrders,
    });
  } catch (error: any) {
    console.error('Admin stats error:', error);
    return NextResponse.json(
      { code: 'INTERNAL_ERROR', message: '통계 데이터를 불러오는데 실패했습니다.' },
      { status: 500 }
    );
  }
}
