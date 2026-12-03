import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const next = searchParams.get('next') ?? '/';

  if (code) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);

    if (!error && data?.user) {
      // 로그인 사용자 정보를 users 테이블에 동기화
      try {
        const { createAdminClient } = await import('@/lib/supabase/server');
        const supabaseAdmin = createAdminClient();
        await supabaseAdmin.from('users').upsert(
          {
            id: data.user.id,
            email: data.user.email,
            full_name:
              data.user.user_metadata?.full_name ||
              data.user.user_metadata?.name ||
              '',
            avatar_url:
              data.user.user_metadata?.avatar_url ||
              data.user.user_metadata?.picture ||
              '',
            provider: data.user.app_metadata?.provider || 'google',
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'id' }
        );
      } catch (syncError) {
        console.warn('Callback sync user error:', syncError);
      }

      return NextResponse.redirect(`${origin}${next}`);
    }
  }

  // 오류 발생 시 메인 페이지로 복귀
  return NextResponse.redirect(`${origin}/`);
}
