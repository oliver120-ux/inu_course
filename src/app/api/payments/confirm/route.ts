import { NextResponse } from 'next/server';
import { createClient, createAdminClient } from '@/lib/supabase/server';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { paymentKey, orderId, amount } = body;

    if (!paymentKey || !orderId || amount === undefined) {
      return NextResponse.json(
        { code: 'INVALID_REQUEST', message: 'paymentKey, orderId, amount가 모두 필요합니다.' },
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

    // 2. orderId(order_number)로 orders 조회
    const { data: order, error: orderFetchError } = await adminSupabase
      .from('orders')
      .select('*')
      .eq('order_number', orderId)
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
        { code: 'FORBIDDEN', message: '본인의 주문만 결제할 수 있습니다.' },
        { status: 403 }
      );
    }

    // 7. 이미 'completed'인 주문으로 다시 요청이 오면(새로고침 등) 중복 승인하지 말고 성공 응답
    if (order.status === 'completed') {
      return NextResponse.json({
        success: true,
        alreadyCompleted: true,
        orderId: order.order_number,
        amount: order.total_price,
        status: 'completed',
      });
    }

    // status가 'pending'인지 확인
    if (order.status !== 'pending') {
      return NextResponse.json(
        { code: 'INVALID_STATUS', message: `현재 결제를 승인할 수 없는 주문 상태입니다. (현재: ${order.status})` },
        { status: 400 }
      );
    }

    // 2. 요청으로 받은 amount와 DB의 total_price 비교 (금액 위변조 방지)
    const requestAmount = Number(amount);
    const dbPrice = Number(order.total_price);
    if (requestAmount !== dbPrice) {
      return NextResponse.json(
        {
          code: 'AMOUNT_MISMATCH',
          message: `결제 금액이 일치하지 않습니다. (요청: ${requestAmount}원, 실제: ${dbPrice}원)`,
        },
        { status: 400 }
      );
    }

    // 3. 토스 결제 승인 API 호출
    const secretKey = process.env.TOSS_SECRET_KEY || 'test_gsk_docs_OaPz8L5KdmQXkzRz3y47BMw6';
    const basicAuth = Buffer.from(`${secretKey}:`).toString('base64');

    const tossResponse = await fetch('https://api.tosspayments.com/v1/payments/confirm', {
      method: 'POST',
      headers: {
        'Authorization': `Basic ${basicAuth}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        paymentKey,
        orderId,
        amount: requestAmount,
      }),
    });

    const tossData = await tossResponse.json();

    // 6. 토스 승인 실패 시 처리
    if (!tossResponse.ok) {
      console.error('Toss payment confirm failed:', tossData);
      // status를 'failed'로 변경
      await adminSupabase
        .from('orders')
        .update({ status: 'failed' })
        .eq('id', order.id);

      return NextResponse.json(
        {
          code: tossData.code || 'PAYMENT_FAILED',
          message: tossData.message || '결제 승인 처리에 실패했습니다.',
        },
        { status: tossResponse.status || 400 }
      );
    }

    // 4. 승인 성공 시 orders 업데이트
    const paymentMethod = tossData.method || tossData.type || '간편결제';
    const approvedAt = tossData.approvedAt || new Date().toISOString();

    const { error: updateError } = await adminSupabase
      .from('orders')
      .update({
        status: 'completed',
        payment_key: paymentKey,
        payment_method: paymentMethod,
        approved_at: approvedAt,
      })
      .eq('id', order.id);

    if (updateError) {
      console.error('Failed to update order status to completed:', updateError);
    }

    // 5. 해당 사용자의 장바구니 전체 삭제 (carts 및 cart_items)
    await Promise.all([
      adminSupabase.from('carts').delete().eq('user_id', user.id),
      adminSupabase.from('cart_items').delete().eq('user_id', user.id),
    ]);

    return NextResponse.json({
      success: true,
      orderId: order.order_number,
      amount: order.total_price,
      status: 'completed',
      paymentMethod,
      approvedAt,
    });
  } catch (err: any) {
    console.error('Unexpected error in /api/payments/confirm:', err);
    return NextResponse.json(
      { code: 'INTERNAL_SERVER_ERROR', message: err.message || '결제 처리 중 서버 오류가 발생했습니다.' },
      { status: 500 }
    );
  }
}
