import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { id, email, full_name, avatar_url, provider } = body;

    if (!id || !email) {
      return NextResponse.json(
        { error: 'id and email are required' },
        { status: 400 }
      );
    }

    const supabaseAdmin = createAdminClient();

    // upsert users table
    const { data, error } = await supabaseAdmin
      .from('users')
      .upsert(
        {
          id,
          email,
          full_name: full_name || '',
          avatar_url: avatar_url || '',
          provider: provider || 'google',
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'id' }
      )
      .select()
      .single();

    if (error) {
      console.warn('Sync user error (table might need to be created in Supabase SQL editor):', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, user: data });
  } catch (err: any) {
    console.error('Unexpected error in sync-user:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
