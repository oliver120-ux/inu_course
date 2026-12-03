-- ==========================================================
-- 1. 주문번호 생성용 시퀀스
-- ==========================================================
CREATE SEQUENCE IF NOT EXISTS public.order_no_seq START 1;

-- ==========================================================
-- 2. orders 테이블 생성
-- ==========================================================
CREATE TABLE IF NOT EXISTS public.orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_no TEXT NOT NULL UNIQUE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE DEFAULT auth.uid(),
  total_count INT NOT NULL DEFAULT 0,
  total_credits NUMERIC NOT NULL DEFAULT 0,
  total_price INT NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'completed' CHECK (status IN ('completed', 'cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  cancelled_at TIMESTAMPTZ NULL
);

-- ==========================================================
-- 3. order_items 테이블 생성 (과목 스냅샷 포함)
-- ==========================================================
CREATE TABLE IF NOT EXISTS public.order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  course_id INT8 NULL REFERENCES public.courses("순번") ON DELETE SET NULL,
  교과목명 TEXT NOT NULL,
  담당교수 TEXT,
  시간표 TEXT,
  이수구분 TEXT,
  이수영역 TEXT,
  학점 NUMERIC,
  수강가격 INT,
  CONSTRAINT order_items_order_course_unique UNIQUE (order_id, course_id)
);

-- ==========================================================
-- 4. 명시적 권한 부여 (AGENTS.md 규칙)
-- ==========================================================
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.orders TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.order_items TO anon, authenticated;

-- ==========================================================
-- 5. RLS(Row Level Security) 활성화 및 Policy 설정
-- ==========================================================
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own orders" ON public.orders;
DROP POLICY IF EXISTS "Users can view own order_items" ON public.order_items;

-- orders: 본인 주문만 SELECT 가능
CREATE POLICY "Users can view own orders"
ON public.orders
FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

-- order_items: 본인 주문에 속한 항목만 SELECT 가능
CREATE POLICY "Users can view own order_items"
ON public.order_items
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.orders o
    WHERE o.id = order_items.order_id
      AND o.user_id = auth.uid()
  )
);

-- ==========================================================
-- 6. create_order() 함수 (트랜잭션으로 주문 생성 및 장바구니 비우기)
-- ==========================================================
CREATE OR REPLACE FUNCTION public.create_order()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_order_id UUID;
  v_order_no TEXT;
  v_total_count INT := 0;
  v_total_credits NUMERIC := 0;
  v_total_price INT := 0;
  v_cart_count INT := 0;
BEGIN
  -- 1) 로그인 확인
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION '로그인이 필요한 작업입니다.';
  END IF;

  -- 2) 현재 사용자의 장바구니 과목 수 확인
  SELECT COUNT(*) INTO v_cart_count
  FROM public.carts
  WHERE user_id = v_user_id;

  IF v_cart_count = 0 THEN
    RAISE EXCEPTION '장바구니가 비어 있습니다.';
  END IF;

  -- 3) 장바구니 내 과목들의 최신 학점, 수강가격 및 개수 합산
  SELECT
    COUNT(c."순번"),
    COALESCE(SUM(c."학점"), 0),
    COALESCE(SUM(c."수강가격"), 0)
  INTO
    v_total_count,
    v_total_credits,
    v_total_price
  FROM public.carts ca
  JOIN public.courses c ON ca.course_id = c."순번"
  WHERE ca.user_id = v_user_id;

  -- 4) 사람이 읽을 수 있는 order_no 생성 (예: INU-20261119-0001)
  v_order_no := 'INU-' || TO_CHAR(NOW(), 'YYYYMMDD') || '-' || LPAD(NEXTVAL('public.order_no_seq')::TEXT, 4, '0');

  -- 5) orders 테이블에 저장
  INSERT INTO public.orders (
    order_no,
    user_id,
    total_count,
    total_credits,
    total_price,
    status
  ) VALUES (
    v_order_no,
    v_user_id,
    v_total_count,
    v_total_credits,
    v_total_price,
    'completed'
  ) RETURNING id INTO v_order_id;

  -- 6) order_items 테이블에 스냅샷 데이터 저장
  INSERT INTO public.order_items (
    order_id,
    course_id,
    교과목명,
    담당교수,
    시간표,
    이수구분,
    이수영역,
    학점,
    수강가격
  )
  SELECT
    v_order_id,
    c."순번",
    c."교과목명",
    c."담당교수",
    COALESCE(c."시간표(교시)", c."시간표(시간)", '시간 미지정'),
    c."이수구분",
    c."이수영역",
    c."학점",
    c."수강가격"
  FROM public.carts ca
  JOIN public.courses c ON ca.course_id = c."순번"
  WHERE ca.user_id = v_user_id;

  -- 7) 해당 사용자의 carts 비우기
  DELETE FROM public.carts
  WHERE user_id = v_user_id;

  -- 8) 결과 반환 (id, order_no)
  RETURN jsonb_build_object(
    'order_id', v_order_id,
    'order_no', v_order_no,
    'total_count', v_total_count,
    'total_credits', v_total_credits,
    'total_price', v_total_price
  );
END;
$$;

-- ==========================================================
-- 7. cancel_order(order_id) 함수 (본인 주문 취소)
-- ==========================================================
CREATE OR REPLACE FUNCTION public.cancel_order(p_order_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_order RECORD;
BEGIN
  -- 1) 로그인 확인
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION '로그인이 필요한 작업입니다.';
  END IF;

  -- 2) 주문 조회 및 본인/상태 검증
  SELECT * INTO v_order
  FROM public.orders
  WHERE id = p_order_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION '주문을 찾을 수 없습니다.';
  END IF;

  IF v_order.user_id <> v_user_id THEN
    RAISE EXCEPTION '본인의 주문만 취소할 수 있습니다.';
  END IF;

  IF v_order.status <> 'completed' THEN
    RAISE EXCEPTION '이미 취소되었거나 취소할 수 없는 상태의 주문입니다.';
  END IF;

  -- 3) 상태 변경
  UPDATE public.orders
  SET status = 'cancelled',
      cancelled_at = NOW()
  WHERE id = p_order_id;

  RETURN jsonb_build_object(
    'order_id', p_order_id,
    'status', 'cancelled',
    'cancelled_at', NOW()
  );
END;
$$;

-- ==========================================================
-- 8. 함수 실행 권한: authenticated 역할에만 부여
-- ==========================================================
REVOKE ALL ON FUNCTION public.create_order() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_order() TO authenticated;

REVOKE ALL ON FUNCTION public.cancel_order(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.cancel_order(UUID) TO authenticated;
