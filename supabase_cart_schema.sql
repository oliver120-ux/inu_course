-- ==========================================================
-- 1. cart_items 테이블 생성
-- ==========================================================
CREATE TABLE IF NOT EXISTS public.cart_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  course_id INT8 NOT NULL REFERENCES public.courses("순번") ON DELETE CASCADE,
  added_at TIMESTAMPTZ DEFAULT NOW(),
  CONSTRAINT cart_items_user_course_unique UNIQUE (user_id, course_id)
);

-- ==========================================================
-- 2. 명시적 권한 부여 (AGENTS.md 규칙)
-- ==========================================================
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.cart_items TO anon, authenticated;

-- ==========================================================
-- 3. RLS(Row Level Security) 활성화 및 Policy 설정
-- ==========================================================
ALTER TABLE public.cart_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own cart items" ON public.cart_items;
DROP POLICY IF EXISTS "Users can insert own cart items" ON public.cart_items;
DROP POLICY IF EXISTS "Users can delete own cart items" ON public.cart_items;

-- SELECT: 본인 데이터만 조회 가능
CREATE POLICY "Users can view own cart items"
ON public.cart_items
FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

-- INSERT: 로그인한 사용자만 본인 user_id로 삽입 가능
CREATE POLICY "Users can insert own cart items"
ON public.cart_items
FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

-- DELETE: 본인 데이터만 삭제 가능
CREATE POLICY "Users can delete own cart items"
ON public.cart_items
FOR DELETE
TO authenticated
USING (auth.uid() = user_id);
