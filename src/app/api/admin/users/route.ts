import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';

interface UserRow {
  id: string;
  email: string;
  full_name: string | null;
  avatar_url: string | null;
  provider: string | null;
  created_at: string;
  updated_at: string | null;
}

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

interface CartItemRow {
  id: string;
  user_id: string;
  course_id: number;
  added_at: string;
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const userId = searchParams.get('userId'); // 상세 조회용

    const supabase = createAdminClient();

    // =========================================================================
    // 1. 단일 회원 상세 조회 (userId가 전달된 경우)
    // =========================================================================
    if (userId) {
      // 1) 사용자 기본 정보
      const { data: user, error: userError } = await supabase
        .from('users')
        .select('*')
        .eq('id', userId)
        .single();

      if (userError || !user) {
        return NextResponse.json({ error: 'User not found' }, { status: 404 });
      }

      // auth.users 에서 last_sign_in_at 조회
      const { data: authUserData } = await supabase.auth.admin.getUserById(userId);
      const lastSignInAt = authUserData?.user?.last_sign_in_at || user.updated_at || user.created_at;

      // 2) 주문 내역 목록 (주문번호, 상태 뱃지, 과목 수, 금액, 일시)
      const { data: orders, error: ordersError } = await supabase
        .from('orders')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false });

      // 3) 현재 장바구니 목록 (courses 조인)
      const { data: cartItems, error: cartError } = await supabase
        .from('cart_items')
        .select(`
          id,
          course_id,
          added_at,
          courses (*)
        `)
        .eq('user_id', userId)
        .order('added_at', { ascending: false });

      return NextResponse.json({
        user: {
          ...user,
          last_sign_in_at: lastSignInAt,
        },
        orders: orders || [],
        cartItems: cartItems || [],
      });
    }

    // =========================================================================
    // 2. 회원 전체 목록 조회 (검색, 정렬, 페이지네이션)
    // =========================================================================
    const search = searchParams.get('search') || '';
    const sortBy = searchParams.get('sortBy') || 'createdAt'; // 'createdAt' | 'totalSpent'
    const sortOrder = searchParams.get('sortOrder') || 'desc'; // 'asc' | 'desc'
    const page = parseInt(searchParams.get('page') || '1', 10);
    const pageSize = parseInt(searchParams.get('pageSize') || '20', 10);

    // 1) users 테이블 전체 로드 (또는 검색 조건 적용)
    let usersQuery = supabase
      .from('users')
      .select('id, email, full_name, avatar_url, provider, created_at, updated_at');

    if (search.trim()) {
      const q = `%${search.trim()}%`;
      usersQuery = usersQuery.or(`full_name.ilike.${q},email.ilike.${q}`);
    }

    const { data: users, error: usersError } = await usersQuery;

    if (usersError) {
      console.error('Failed to fetch users:', usersError);
      return NextResponse.json({ error: 'Failed to fetch users' }, { status: 500 });
    }

    const allUsers: UserRow[] = (users as UserRow[]) || [];

    // 2) auth.users 목록에서 last_sign_in_at 맵핑
    const { data: authUsersList } = await supabase.auth.admin.listUsers({
      perPage: 1000,
    });

    const lastSignInMap: Record<string, string> = {};
    if (authUsersList?.users) {
      authUsersList.users.forEach((u: any) => {
        if (u.last_sign_in_at) {
          lastSignInMap[u.id] = u.last_sign_in_at;
        }
      });
    }

    // 3) orders 테이블에서 전체 주문 통계 (completed 주문수, 총 결제금액)
    const { data: allOrders } = await supabase
      .from('orders')
      .select('id, user_id, total_price, status');

    const ordersMap: Record<string, { count: number; totalSpent: number }> = {};
    if (allOrders) {
      (allOrders as Array<{ id: string; user_id: string; total_price: number; status: string }>).forEach((o) => {
        if (!ordersMap[o.user_id]) {
          ordersMap[o.user_id] = { count: 0, totalSpent: 0 };
        }
        if (o.status === 'completed') {
          ordersMap[o.user_id].count += 1;
          ordersMap[o.user_id].totalSpent += Number(o.total_price) || 0;
        }
      });
    }

    // 4) cart_items 테이블에서 장바구니 담긴 수
    const { data: allCartItems } = await supabase
      .from('cart_items')
      .select('id, user_id');

    const cartMap: Record<string, number> = {};
    if (allCartItems) {
      (allCartItems as Array<{ id: string; user_id: string }>).forEach((c) => {
        cartMap[c.user_id] = (cartMap[c.user_id] || 0) + 1;
      });
    }

    // 5) 사용자 데이터 병합
    let enrichedUsers = allUsers.map((u: UserRow) => {
      const orderStat = ordersMap[u.id] || { count: 0, totalSpent: 0 };
      const cartCount = cartMap[u.id] || 0;
      const lastSignIn = lastSignInMap[u.id] || u.updated_at || u.created_at;

      return {
        id: u.id,
        email: u.email,
        full_name: u.full_name || '이름 없음',
        avatar_url: u.avatar_url,
        provider: u.provider,
        created_at: u.created_at,
        last_sign_in_at: lastSignIn,
        order_count: orderStat.count,
        total_spent: orderStat.totalSpent,
        cart_count: cartCount,
      };
    });

    // 6) 정렬 처리: 가입일순(createdAt) / 결제금액순(totalSpent)
    enrichedUsers.sort((a, b) => {
      if (sortBy === 'totalSpent') {
        const diff = a.total_spent - b.total_spent;
        return sortOrder === 'asc' ? diff : -diff;
      } else {
        // createdAt
        const timeA = new Date(a.created_at).getTime();
        const timeB = new Date(b.created_at).getTime();
        return sortOrder === 'asc' ? timeA - timeB : timeB - timeA;
      }
    });

    // 7) 페이지네이션 (페이지당 20명)
    const totalCount = enrichedUsers.length;
    const totalPages = Math.ceil(totalCount / pageSize) || 1;
    const startIndex = (page - 1) * pageSize;
    const paginatedUsers = enrichedUsers.slice(startIndex, startIndex + pageSize);

    return NextResponse.json({
      users: paginatedUsers,
      totalCount,
      totalPages,
      page,
      pageSize,
    });
  } catch (error: any) {
    console.error('Admin users API error:', error);
    return NextResponse.json(
      { code: 'INTERNAL_ERROR', message: '회원 목록을 불러오는데 실패했습니다.' },
      { status: 500 }
    );
  }
}
