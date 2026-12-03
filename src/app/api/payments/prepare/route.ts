import { NextResponse } from 'next/server';
import { createClient, createAdminClient } from '@/lib/supabase/server';

export async function POST(request: Request) {
  try {
    // 1. 서버용 supabase 클라이언트로 로그인 사용자 확인
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: '로그인이 필요한 작업입니다.' },
        { status: 401 }
      );
    }

    const adminSupabase = createAdminClient();

    // 2. 서버에서 해당 사용자의 장바구니 목록과 courses를 join 조회
    // (프로젝트에서 사용하는 carts 테이블 우선 조회 후, 없을 시 cart_items 조회 지원)
    let cartRows: any[] = [];
    let cartTable = 'carts';

    const { data: cartsData, error: cartsError } = await adminSupabase
      .from('carts')
      .select(`
        id,
        course_id,
        created_at,
        course:courses (
          "순번",
          "교과목명",
          "담당교수",
          "시간표(교시)",
          "시간표(시간)",
          "이수구분",
          "이수영역",
          "학점",
          "수강가격"
        )
      `)
      .eq('user_id', user.id)
      .order('created_at', { ascending: true });

    if (!cartsError && cartsData && cartsData.length > 0) {
      cartRows = cartsData;
      cartTable = 'carts';
    } else {
      // cart_items 테이블도 확인
      const { data: cartItemsData, error: cartItemsError } = await adminSupabase
        .from('cart_items')
        .select(`
          id,
          course_id,
          added_at,
          course:courses (
            "순번",
            "교과목명",
            "담당교수",
            "시간표(교시)",
            "시간표(시간)",
            "이수구분",
            "이수영역",
            "학점",
            "수강가격"
          )
        `)
        .eq('user_id', user.id);

      if (!cartItemsError && cartItemsData && cartItemsData.length > 0) {
        cartRows = cartItemsData;
        cartTable = 'cart_items';
      }
    }

    // 3. 장바구니가 비어 있으면 400 반환
    if (!cartRows || cartRows.length === 0) {
      return NextResponse.json(
        { error: '장바구니가 비어 있습니다.' },
        { status: 400 }
      );
    }

    // 클라이언트가 보낸 금액은 신뢰하지 않고 서버에서 다시 계산
    let totalCount = 0;
    let totalCredits = 0;
    let totalPrice = 0;
    const orderItemsToInsert: any[] = [];

    const firstCourseName =
      (Array.isArray(cartRows[0].course)
        ? cartRows[0].course[0]?.교과목명
        : cartRows[0].course?.교과목명) || '교과목';

    for (const row of cartRows) {
      const course = Array.isArray(row.course) ? row.course[0] : row.course;
      if (!course) continue;

      const credit = Number(course['학점']) || 0;
      const price = Number(course['수강가격']) || 0;

      totalCount += 1;
      totalCredits += credit;
      totalPrice += price;

      const schedule =
        course['시간표(교시)'] || course['시간표(시간)'] || '시간 미지정';

      orderItemsToInsert.push({
        course_id: course['순번'],
        교과목명: course['교과목명'],
        담당교수: course['담당교수'] || '미배정',
        시간표: schedule,
        이수구분: course['이수구분'] || null,
        이수영역: course['이수영역'] || null,
        학점: credit,
        수강가격: price,
      });
    }

    if (totalCount === 0) {
      return NextResponse.json(
        { error: '유효한 강좌 정보가 장바구니에 없습니다.' },
        { status: 400 }
      );
    }

    // order_name 생성 (예: "AI시대의글쓰기이론과실제 외 1건")
    const orderName =
      totalCount > 1
        ? `${firstCourseName} 외 ${totalCount - 1}건`
        : firstCourseName;

    // 4. 날짜별 고유 order_number 생성
    const { data: orderNumberData, error: orderNumberError } =
      await adminSupabase.rpc('generate_order_number');

    let orderNumber: string;
    if (orderNumberError || !orderNumberData) {
      const today = new Date().toISOString().slice(0, 10).replace(/-/g, '');
      orderNumber = `INU-${today}-${Date.now().toString().slice(-4)}`;
    } else {
      orderNumber = orderNumberData;
    }

    // 5. orders에 status 'pending'으로 레코드 생성
    const { data: newOrder, error: orderInsertError } = await adminSupabase
      .from('orders')
      .insert({
        order_no: orderNumber,
        order_number: orderNumber,
        order_name: orderName,
        user_id: user.id,
        total_count: totalCount,
        total_credits: totalCredits,
        total_price: totalPrice,
        status: 'pending',
      })
      .select('id, order_number, order_name, total_price')
      .single();

    if (orderInsertError || !newOrder) {
      console.error('Failed to insert order:', orderInsertError);
      return NextResponse.json(
        { error: '주문 생성에 실패했습니다: ' + (orderInsertError?.message || '') },
        { status: 500 }
      );
    }

    // order_items에 일괄 삽입
    const itemsWithOrderId = orderItemsToInsert.map((item) => ({
      ...item,
      order_id: newOrder.id,
    }));

    const { error: itemsInsertError } = await adminSupabase
      .from('order_items')
      .insert(itemsWithOrderId);

    // order_items 삽입 실패 시 order 롤백 (삭제)
    if (itemsInsertError) {
      console.error('Failed to insert order_items, rolling back order:', itemsInsertError);
      await adminSupabase.from('orders').delete().eq('id', newOrder.id);
      return NextResponse.json(
        { error: '주문 항목 저장에 실패하여 주문이 취소되었습니다.' },
        { status: 500 }
      );
    }

    // 고객 정보
    const customerEmail = user.email || '';
    const customerName =
      user.user_metadata?.full_name ||
      user.user_metadata?.name ||
      customerEmail.split('@')[0] ||
      '사용자';

    // 6. 응답
    return NextResponse.json({
      orderId: newOrder.order_number,
      orderName: newOrder.order_name,
      amount: newOrder.total_price,
      customerEmail,
      customerName,
    });
  } catch (err: any) {
    console.error('Unexpected error in /api/payments/prepare:', err);
    return NextResponse.json(
      { error: err.message || '서버 오류가 발생했습니다.' },
      { status: 500 }
    );
  }
}
