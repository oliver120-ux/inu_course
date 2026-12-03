import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';

export async function POST(request: Request) {
  try {
    const { orderId } = await request.json();

    if (!orderId) {
      return NextResponse.json({ error: 'orderId is required' }, { status: 400 });
    }

    const adminSupabase = createAdminClient();

    // orders 상태를 'failed'로 변경 (단, 이미 completed인 주문은 변경하지 않음)
    await adminSupabase
      .from('orders')
      .update({ status: 'failed' })
      .eq('order_number', orderId)
      .neq('status', 'completed');

    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error('Error in /api/payments/fail:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
