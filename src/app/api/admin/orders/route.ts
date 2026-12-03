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
  payment_key: string | null;
  payment_method: string | null;
  approved_at: string | null;
  cancelled_at: string | null;
  created_at: string;
}

interface UserRow {
  id: string;
  email: string;
  full_name: string | null;
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const orderId = searchParams.get('orderId');

    const supabase = createAdminClient();

    // =========================================================================
    // 1. 주문 상세 조회 (orderId 전달 시)
    // =========================================================================
    if (orderId) {
      const { data: order, error: orderError } = await supabase
        .from('orders')
        .select('*')
        .or(`id.eq.${orderId},order_number.eq.${orderId}`)
        .single();

      if (orderError || !order) {
        return NextResponse.json({ error: 'Order not found' }, { status: 404 });
      }

      // 사용자 정보 조회
      const { data: user } = await supabase
        .from('users')
        .select('id, email, full_name')
        .eq('id', order.user_id)
        .single();

      // order_items 목록 조회
      const { data: items } = await supabase
        .from('order_items')
        .select('*')
        .eq('order_id', order.id);

      return NextResponse.json({
        order: {
          ...order,
          user_email: user?.email || '알 수 없음',
          user_name: user?.full_name || '사용자',
        },
        items: items || [],
      });
    }

    // =========================================================================
    // 2. 주문 전체 목록 조회 (필터, 검색, 정렬, 페이지네이션)
    // =========================================================================
    const status = searchParams.get('status') || 'all'; // all | completed | pending | failed | cancelled
    const period = searchParams.get('period') || 'all'; // all | today | 7d | 30d
    const search = (searchParams.get('search') || '').trim();
    const page = parseInt(searchParams.get('page') || '1', 10);
    const pageSize = parseInt(searchParams.get('pageSize') || '20', 10);
    const isExport = searchParams.get('export') === 'true'; // CSV 내보내기용

    // 기간 계산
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
    }

    // 1) 기본 쿼리 생성
    let query = supabase
      .from('orders')
      .select('*')
      .order('created_at', { ascending: false });

    if (status !== 'all') {
      query = query.eq('status', status);
    }

    if (startDate) {
      query = query.gte('created_at', startDate.toISOString());
    }

    const { data: rawOrders, error: ordersError } = await query;

    if (ordersError) {
      console.error('Failed to fetch orders:', ordersError);
      return NextResponse.json({ error: 'Failed to fetch orders' }, { status: 500 });
    }

    const allOrders: OrderRow[] = (rawOrders as OrderRow[]) || [];

    // 2) 사용자 정보 매핑
    const userIds = Array.from(new Set(allOrders.map((o) => o.user_id).filter(Boolean)));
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

    // 3) 주문번호 또는 이메일 검색 필터링
    let filteredOrders = allOrders.map((o) => ({
      ...o,
      user_email: userMap[o.user_id]?.email || '알 수 없음',
      user_name: userMap[o.user_id]?.full_name || '사용자',
    }));

    if (search) {
      const lowerSearch = search.toLowerCase();
      filteredOrders = filteredOrders.filter(
        (o) =>
          (o.order_number && o.order_number.toLowerCase().includes(lowerSearch)) ||
          o.user_email.toLowerCase().includes(lowerSearch) ||
          o.user_name.toLowerCase().includes(lowerSearch)
      );
    }

    // 4) CSV 내보내기 요청인 경우 전체 목록 반환
    if (isExport) {
      return NextResponse.json({ orders: filteredOrders });
    }

    // 5) 페이지네이션 적용
    const totalCount = filteredOrders.length;
    const totalPages = Math.ceil(totalCount / pageSize) || 1;
    const startIndex = (page - 1) * pageSize;
    const paginatedOrders = filteredOrders.slice(startIndex, startIndex + pageSize);

    return NextResponse.json({
      orders: paginatedOrders,
      totalCount,
      totalPages,
      page,
      pageSize,
    });
  } catch (error: any) {
    console.error('Admin orders API error:', error);
    return NextResponse.json(
      { code: 'INTERNAL_ERROR', message: '주문 목록을 불러오는데 실패했습니다.' },
      { status: 500 }
    );
  }
}

// =========================================================================
// 3. 관리자 주문 취소 & 미결제(30분 초과 pending) 정리 API (POST)
// =========================================================================
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const { action, orderId, cancelReason = '관리자 수강신청 취소' } = body;

    const supabase = createAdminClient();

    // [ACTION 1] 관리자 주문 취소 (토스 결제 취소 API 연동)
    if (action === 'cancel') {
      if (!orderId) {
        return NextResponse.json({ error: 'orderId가 필요합니다.' }, { status: 400 });
      }

      // 주문 조회
      const { data: order, error: fetchError } = await supabase
        .from('orders')
        .select('*')
        .or(`id.eq.${orderId},order_number.eq.${orderId}`)
        .single();

      if (fetchError || !order) {
        return NextResponse.json({ error: '해당 주문을 찾을 수 없습니다.' }, { status: 404 });
      }

      if (order.status !== 'completed') {
        return NextResponse.json(
          { error: '주문완료(completed) 상태의 주문만 취소할 수 있습니다.' },
          { status: 400 }
        );
      }

      // 토스 취소 API 호출 (payment_key가 있는 경우)
      if (order.payment_key) {
        const secretKey = process.env.TOSS_SECRET_KEY || 'test_sk_c19AUc0Pyi7FRqW7wsz19lOcnBSOwCwLsc';
        const basicAuth = Buffer.from(`${secretKey}:`).toString('base64');

        const tossCancelUrl = `https://api.tosspayments.com/v1/payments/${encodeURIComponent(
          order.payment_key
        )}/cancel`;

        const tossResponse = await fetch(tossCancelUrl, {
          method: 'POST',
          headers: {
            Authorization: `Basic ${basicAuth}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            cancelReason: `[관리자 취소] ${cancelReason}`,
          }),
        });

        const tossData = await tossResponse.json();

        if (!tossResponse.ok) {
          console.error('Toss payment admin cancel failed:', tossData);
          return NextResponse.json(
            {
              code: tossData.code || 'CANCEL_FAILED',
              message: tossData.message || '토스 결제 취소 처리에 실패했습니다.',
            },
            { status: tossResponse.status || 400 }
          );
        }
      }

      // 주문 상태 cancelled 로 갱신
      const cancelledAt = new Date().toISOString();
      const { error: updateError } = await supabase
        .from('orders')
        .update({
          status: 'cancelled',
          cancelled_at: cancelledAt,
        })
        .eq('id', order.id);

      if (updateError) {
        return NextResponse.json({ error: '주문 상태 갱신 실패' }, { status: 500 });
      }

      return NextResponse.json({
        success: true,
        message: '주문이 취소되고 결제 환불 처리가 완료되었습니다.',
        orderId: order.order_number,
        cancelledAt,
      });
    }

    // [ACTION 2] 30분 넘게 'pending'으로 남은 주문 일괄 'failed' 처리
    if (action === 'cleanupPending') {
      const thirtyMinutesAgo = new Date(Date.now() - 30 * 60 * 1000).toISOString();

      const { data: pendingOrders, error: findError } = await supabase
        .from('orders')
        .select('id, order_number, created_at')
        .eq('status', 'pending')
        .lt('created_at', thirtyMinutesAgo);

      if (findError) {
        console.error('Find pending error:', findError);
        return NextResponse.json({ error: '미결제 주문 조회 실패' }, { status: 500 });
      }

      const count = pendingOrders ? pendingOrders.length : 0;
      if (count === 0) {
        return NextResponse.json({
          success: true,
          count: 0,
          message: '30분이 경과한 미결제 주문이 없습니다.',
        });
      }

      const idsToUpdate = (pendingOrders as Array<{ id: string }>).map((o) => o.id);
      const { error: batchUpdateError } = await supabase
        .from('orders')
        .update({ status: 'failed' })
        .in('id', idsToUpdate);

      if (batchUpdateError) {
        console.error('Batch update error:', batchUpdateError);
        return NextResponse.json({ error: '미결제 일괄 처리 실패' }, { status: 500 });
      }

      return NextResponse.json({
        success: true,
        count,
        message: `${count}건의 30분 초과 미결제 주문을 'failed' 처리했습니다.`,
      });
    }

    return NextResponse.json({ error: '유효하지 않은 action 입니다.' }, { status: 400 });
  } catch (error: any) {
    console.error('Admin orders POST error:', error);
    return NextResponse.json(
      { code: 'INTERNAL_ERROR', message: error.message || '요청 처리 실패' },
      { status: 500 }
    );
  }
}
