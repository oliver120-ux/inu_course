import { NextResponse } from 'next/server';
import { createClient, createAdminClient } from '@/lib/supabase/server';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { orderId, cancelReason = '사용자 수강신청 취소' } = body;

    if (!orderId) {
      return NextResponse.json(
        { code: 'INVALID_REQUEST', message: 'orderId가 필요합니다.' },
        { status: 400 }
      );
    }

    // 1. 로그인 사용자 확인
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { code: 'UNAUTHORIZED', message: '로그인이 필요한 작업입니다.' },
        { status: 401 }
      );
    }

    const adminSupabase = createAdminClient();

    // 2. orderId(order_number 또는 id)로 orders 조회
    const { data: order, error: orderFetchError } = await adminSupabase
      .from('orders')
      .select('*')
      .or(`id.eq.${orderId},order_number.eq.${orderId}`)
      .single();

    if (orderFetchError || !order) {
      return NextResponse.json(
        { code: 'ORDER_NOT_FOUND', message: '해당 주문을 찾을 수 없습니다.' },
        { status: 404 }
      );
    }

    // 본인 주문인지 확인
    if (order.user_id !== user.id) {
      return NextResponse.json(
        { code: 'FORBIDDEN', message: '본인의 주문만 취소할 수 있습니다.' },
        { status: 403 }
      );
    }

    // status가 'completed'인지 확인
    if (order.status !== 'completed') {
      return NextResponse.json(
        { code: 'INVALID_STATUS', message: '주문완료 상태의 주문만 취소할 수 있습니다.' },
        { status: 400 }
      );
    }

    // 3. 토스 결제 취소 API 호출 (paymentKey가 존재하는 경우)
    if (order.payment_key) {
      const secretKey = process.env.TOSS_SECRET_KEY || 'test_gsk_docs_OaPz8L5KdmQXkzRz3y47BMw6';
      const basicAuth = Buffer.from(`${secretKey}:`).toString('base64');

      const tossCancelUrl = `https://api.tosspayments.com/v1/payments/${encodeURIComponent(order.payment_key)}/cancel`;

      const tossResponse = await fetch(tossCancelUrl, {
        method: 'POST',
        headers: {
          'Authorization': `Basic ${basicAuth}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          cancelReason,
        }),
      });

      const tossData = await tossResponse.json();

      if (!tossResponse.ok) {
        console.error('Toss payment cancel failed:', tossData);
        return NextResponse.json(
          {
            code: tossData.code || 'CANCEL_FAILED',
            message: tossData.message || '토스 결제 취소 처리에 실패했습니다.',
          },
          { status: tossResponse.status || 400 }
        );
      }
    }

    // 4. 취소 성공 시 orders 업데이트 (삭제하지 않고 이력 보존)
    const cancelledAt = new Date().toISOString();
    const { error: updateError } = await adminSupabase
      .from('orders')
      .update({
        status: 'cancelled',
        cancelled_at: cancelledAt,
      })
      .eq('id', order.id);

    if (updateError) {
      console.error('Failed to update order status to cancelled:', updateError);
      return NextResponse.json(
        { code: 'UPDATE_FAILED', message: '주문 상태 갱신에 실패했습니다.' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      orderId: order.order_number,
      status: 'cancelled',
      cancelledAt,
    });
  } catch (err: any) {
    console.error('Unexpected error in /api/payments/cancel:', err);
    return NextResponse.json(
      { code: 'INTERNAL_SERVER_ERROR', message: err.message || '서버 오류가 발생했습니다.' },
      { status: 500 }
    );
  }
}
