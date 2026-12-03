<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Supabase Database Guidelines

테이블 생성 및 액세스 시 다음 규칙을 항상 준수합니다:

1. **명시적 권한 부여 (GRANT)**
   - `anon` 및 `authenticated` 역할(Role)이 PostgREST API를 통해 테이블에 접근할 수 있도록 명시적인 GRANT SQL 문(`SELECT`, `INSERT`, `UPDATE`, `DELETE` 등)을 반드시 포함합니다.
   ```sql
   GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE <table_name> TO anon, authenticated;
   ```

2. **RLS(Row Level Security) 활성화 및 Policy 설정**
   - 생성하는 모든 테이블에 대해 RLS를 반드시 활성화합니다.
   ```sql
   ALTER TABLE <table_name> ENABLE ROW LEVEL SECURITY;
   ```
   - 인증된 사용자(`authenticated`)만 읽고 쓸 수 있도록 정책(Policy)을 함께 작성합니다.
   ```sql
   CREATE POLICY "Allow authenticated read and write"
   ON <table_name>
   FOR ALL
   TO authenticated
   USING (true)
   WITH CHECK (true);
   ```
   *(필요 시 `auth.uid()` 기반 소유권 검사 등 세부 조건 적용)*

