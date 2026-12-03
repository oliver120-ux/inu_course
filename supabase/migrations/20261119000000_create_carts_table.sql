-- ==========================================================
-- 1. carts 테이블 생성
-- ==========================================================
CREATE TABLE IF NOT EXISTS public.carts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE DEFAULT auth.uid(),
  course_id INT8 NOT NULL REFERENCES public.courses("순번") ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  CONSTRAINT carts_user_course_unique UNIQUE (user_id, course_id)
);

-- ==========================================================
-- 2. 명시적 권한 부여 (AGENTS.md 규칙)
-- ==========================================================
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.carts TO anon, authenticated;

-- ==========================================================
-- 3. RLS(Row Level Security) 활성화 및 Policy 설정
-- ==========================================================
ALTER TABLE public.carts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own cart items" ON public.carts;
DROP POLICY IF EXISTS "Users can insert own cart items" ON public.carts;
DROP POLICY IF EXISTS "Users can delete own cart items" ON public.carts;

-- SELECT: 본인 데이터만 조회 가능
CREATE POLICY "Users can view own cart items"
ON public.carts
FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

-- INSERT: 로그인한 사용자만 본인 user_id로 삽입 가능
CREATE POLICY "Users can insert own cart items"
ON public.carts
FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

-- DELETE: 본인 데이터만 삭제 가능
CREATE POLICY "Users can delete own cart items"
ON public.carts
FOR DELETE
TO authenticated
USING (auth.uid() = user_id);
