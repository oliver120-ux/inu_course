import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { verifyAdminToken } from '@/lib/adminAuth';

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // /api/admin/login 은 인증 검사 대상에서 제외
  if (pathname === '/api/admin/login') {
    return NextResponse.next();
  }

  // /admin/* 또는 /api/admin/* 경로 보호
  const isAdminPage = pathname === '/admin' || pathname.startsWith('/admin/');
  const isAdminApi = pathname.startsWith('/api/admin/');

  if (isAdminPage || isAdminApi) {
    const adminSession = request.cookies.get('admin_session')?.value;
    const sessionSecret = process.env.ADMIN_SESSION_SECRET;

    const payload =
      adminSession && sessionSecret
        ? await verifyAdminToken(adminSession, sessionSecret)
        : null;

    if (!payload) {
      if (isAdminApi) {
        return NextResponse.json(
          { code: 'UNAUTHORIZED', message: '관리자 인증이 필요합니다.' },
          { status: 401 }
        );
      }

      // 페이지 요청의 경우 메인으로 리다이렉트
      const url = request.nextUrl.clone();
      url.pathname = '/';
      url.search = '';
      return NextResponse.redirect(url);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/admin/:path*', '/api/admin/:path*'],
};
