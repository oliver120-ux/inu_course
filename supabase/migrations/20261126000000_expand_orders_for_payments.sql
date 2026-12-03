-- ==========================================================
-- 1. 일자별 주문 순번 카운터 테이블 (동시성 제어용 row lock 지원)
-- ==========================================================
CREATE TABLE IF NOT EXISTS public.order_counter (
  order_date DATE PRIMARY KEY,
  last_seq INT NOT NULL DEFAULT 0
);

-- ==========================================================
-- 2. 한국 시간 기준 일자별 주문번호 생성 함수 (INU-YYYYMMDD-0001)
-- ==========================================================
CREATE OR REPLACE FUNCTION public.generate_order_number()
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_today DATE := (NOW() AT TIME ZONE 'Asia/Seoul')::DATE;
  v_seq INT;
  v_order_number TEXT;
BEGIN
  -- INSERT ON CONFLICT DO UPDATE로 동시 요청 시에도 안전한 행 잠금(Row Lock) 획득
  INSERT INTO public.order_counter (order_date, last_seq)
  VALUES (v_today, 1)
  ON CONFLICT (order_date)
  DO UPDATE SET last_seq = public.order_counter.last_seq + 1
  RETURNING last_seq INTO v_seq;

  v_order_number := 'INU-' || TO_CHAR(v_today, 'YYYYMMDD') || '-' || LPAD(v_seq::TEXT, 4, '0');
  RETURN v_order_number;
END;
$$;

-- ==========================================================
-- 3. orders 테이블 확장: 토스 결제 필드 추가 및 status check 제약조건 변경
-- ==========================================================
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS order_number TEXT;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS order_name TEXT;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS payment_key TEXT;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS payment_method TEXT;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS approved_at TIMESTAMPTZ;

-- 기존 데이터가 있다면 order_number를 order_no 값으로 채우기
UPDATE public.orders SET order_number = order_no WHERE order_number IS NULL;

-- order_number에 UNIQUE 및 NOT NULL 적용
ALTER TABLE public.orders ALTER COLUMN order_number SET NOT NULL;
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'orders_order_number_key'
  ) THEN
    ALTER TABLE public.orders ADD CONSTRAINT orders_order_number_key UNIQUE (order_number);
  END IF;
END $$;

-- status 기본값 변경 및 check 제약조건 업데이트 ('pending', 'completed', 'cancelled', 'failed')
ALTER TABLE public.orders ALTER COLUMN status SET DEFAULT 'pending';

ALTER TABLE public.orders DROP CONSTRAINT IF EXISTS orders_status_check;
ALTER TABLE public.orders ADD CONSTRAINT orders_status_check CHECK (status IN ('pending', 'completed', 'cancelled', 'failed'));

-- ==========================================================
-- 4. AGENTS.md 규칙 준수: GRANT 명시
-- ==========================================================
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.orders TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.order_counter TO anon, authenticated;

-- ==========================================================
-- 5. RLS(Row Level Security) 설정
-- ==========================================================
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_counter ENABLE ROW LEVEL SECURITY;

-- orders: SELECT 정책 (기존 유지 - 본인 주문만 조회)
DROP POLICY IF EXISTS "Users can view own orders" ON public.orders;
CREATE POLICY "Users can view own orders"
ON public.orders
FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

-- orders: INSERT/UPDATE는 클라이언트 직접 실행 차단 (RPC 또는 SERVICE_ROLE_KEY 서버에서만 처리)
DROP POLICY IF EXISTS "Users can insert own orders" ON public.orders;
DROP POLICY IF EXISTS "Users can update own orders" ON public.orders;

-- ==========================================================
-- 6. create_order() 함수 갱신: order_number, order_name, status 'pending' 반영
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
  v_order_number TEXT;
  v_order_name TEXT;
  v_first_course_name TEXT;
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

  -- 4) 대표 교과목명 조회 (order_name용)
  SELECT c."교과목명" INTO v_first_course_name
  FROM public.carts ca
  JOIN public.courses c ON ca.course_id = c."순번"
  WHERE ca.user_id = v_user_id
  ORDER BY ca.created_at ASC
  LIMIT 1;

  IF v_total_count > 1 THEN
    v_order_name := v_first_course_name || ' 외 ' || (v_total_count - 1)::TEXT || '건';
  ELSE
    v_order_name := v_first_course_name;
  END IF;

  -- 5) 날짜별 순번 주문번호 생성 (INU-YYYYMMDD-0001)
  v_order_number := public.generate_order_number();

  -- 6) orders 테이블에 저장 (status 기본 'pending', order_no 및 order_number 동시 저장)
  INSERT INTO public.orders (
    order_no,
    order_number,
    order_name,
    user_id,
    total_count,
    total_credits,
    total_price,
    status
  ) VALUES (
    v_order_number,
    v_order_number,
    v_order_name,
    v_user_id,
    v_total_count,
    v_total_credits,
    v_total_price,
    'pending'
  ) RETURNING id INTO v_order_id;

  -- 7) order_items 테이블에 스냅샷 데이터 저장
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

  -- 8) 해당 사용자의 carts 비우기
  DELETE FROM public.carts
  WHERE user_id = v_user_id;

  -- 9) 결과 반환
  RETURN jsonb_build_object(
    'order_id', v_order_id,
    'order_no', v_order_number,
    'order_number', v_order_number,
    'order_name', v_order_name,
    'total_count', v_total_count,
    'total_credits', v_total_credits,
    'total_price', v_total_price,
    'status', 'pending'
  );
END;
$$;

-- ==========================================================
-- 7. cancel_order(order_id) 함수 갱신: 'pending', 'completed' 취소 지원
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
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION '로그인이 필요한 작업입니다.';
  END IF;

  SELECT * INTO v_order
  FROM public.orders
  WHERE id = p_order_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION '주문을 찾을 수 없습니다.';
  END IF;

  IF v_order.user_id <> v_user_id THEN
    RAISE EXCEPTION '본인의 주문만 취소할 수 있습니다.';
  END IF;

  IF v_order.status NOT IN ('pending', 'completed') THEN
    RAISE EXCEPTION '이미 취소되었거나 취소할 수 없는 상태의 주문입니다.';
  END IF;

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
-- 8. 함수 권한 설정
-- ==========================================================
REVOKE ALL ON FUNCTION public.generate_order_number() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.generate_order_number() TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.create_order() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_order() TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.cancel_order(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.cancel_order(UUID) TO authenticated, service_role;
