import { NextRequest, NextResponse } from 'next/server';
import { signAdminToken } from '@/lib/adminAuth';

// 5회 연속 틀릴 시 1분 동안 잠금 (IP 기반 인메모리 레이트 리미트)
interface AttemptRecord {
  count: number;
  blockedUntil: number;
}

const loginAttempts = new Map<string, AttemptRecord>();

function getClientIp(req: NextRequest): string {
  return (
    req.headers.get('x-forwarded-for')?.split(',')[0].trim() ||
    req.headers.get('x-real-ip') ||
    'anonymous'
  );
}

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const now = Date.now();

    const record = loginAttempts.get(ip);
    if (record && record.blockedUntil > now) {
      const remainingSec = Math.ceil((record.blockedUntil - now) / 1000);
      return NextResponse.json(
        {
          code: 'TOO_MANY_ATTEMPTS',
          message: `비밀번호 5회 오류로 인해 시도가 차단되었습니다. ${remainingSec}초 후에 다시 시도해 주세요.`,
        },
        { status: 429 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const { password } = body;

    const adminPassword = process.env.ADMIN_PASSWORD;
    const sessionSecret = process.env.ADMIN_SESSION_SECRET;

    if (!adminPassword || !sessionSecret) {
      console.error('ADMIN_PASSWORD or ADMIN_SESSION_SECRET is not configured.');
      return NextResponse.json(
        { code: 'SERVER_MISCONFIG', message: '서버 관리자 설정이 누락되었습니다.' },
        { status: 500 }
      );
    }

    // 비밀번호 비교
    if (typeof password !== 'string' || password !== adminPassword) {
      const currentCount = (record?.count || 0) + 1;
      if (currentCount >= 5) {
        loginAttempts.set(ip, {
          count: 0,
          blockedUntil: now + 60 * 1000, // 1분 동안 차단
        });
        return NextResponse.json(
          {
            code: 'TOO_MANY_ATTEMPTS',
            message: '비밀번호를 5회 연속 틀렸습니다. 1분 동안 시도가 제한됩니다.',
          },
          { status: 429 }
        );
      } else {
        loginAttempts.set(ip, {
          count: currentCount,
          blockedUntil: 0,
        });
        return NextResponse.json(
          {
            code: 'INVALID_PASSWORD',
            message: '비밀번호가 올바르지 않습니다.',
            remainingAttempts: 5 - currentCount,
          },
          { status: 401 }
        );
      }
    }

    // 로그인 성공: 이전 실패 기록 리셋
    loginAttempts.delete(ip);

    // 토큰 서명 생성 (2시간)
    const token = await signAdminToken(sessionSecret);

    const response = NextResponse.json({
      success: true,
      message: '관리자 인증에 성공했습니다.',
    });

    // 쿠키 설정: admin_session, httpOnly, secure, sameSite=strict, 만료 2시간 (7200초)
    response.cookies.set({
      name: 'admin_session',
      value: token,
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 2 * 60 * 60, // 2시간
      path: '/',
    });

    return response;
  } catch (error: any) {
    console.error('Admin login error:', error);
    return NextResponse.json(
      { code: 'INTERNAL_ERROR', message: '로그인 처리 중 오류가 발생했습니다.' },
      { status: 500 }
    );
  }
}
