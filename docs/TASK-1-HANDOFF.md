# TASK-1 · Scaffold and test gates

- Owner / worktree: Codex / `C:\Users\hp\AsErp`
- Status: implemented; application gates pass, external database/browser confirmation pending
- Scope: root workspace, API health, web shell, unit/browser/database test gates

## Changes

- Added root npm workspace structure and strict TypeScript baseline.
- Added Express `createApp()` and separate server startup.
- Added exact database-independent `GET /health` contract.
- Added React/Vite shell with accessible `ERP application shell` heading.
- Added API/web smoke tests, Playwright shell test, Supabase config, and pgTAP harness test.
- Added explicit Supabase preflight that reports `BLOCKED_EXTERNAL_PREREQUISITE`.

## Verification

- `npm run lint`: passed for API, web, and E2E packages.
- `npm run typecheck`: passed for API, web, and E2E packages.
- `npm run test`: API and web smoke tests passed in the user PowerShell run.
- Direct API smoke check with Node 22 type stripping: passed, `200 {"status":"ok"}`.
- `npm run db:test`: now reaches the Docker preflight and is blocked as `BLOCKED_EXTERNAL_PREREQUISITE: docker info` because Docker Desktop is not running.
- `npm run test`: blocked by sandbox `spawn EPERM` when Vitest tries to start its esbuild worker.
- `npm run typecheck`: passed after the online dependency install.
- `npm install`: completed after npm offline mode was disabled; the lockfile now matches the installed workspace packages.

## Database / migration status

No domain migrations were added. The Supabase database gate was not passed and is explicitly blocked by missing local Supabase CLI/Docker prerequisites.

## Remaining limitations

The scaffold is a tested implementation candidate, not a fully verified slice until dependencies can be installed from the declared package versions, Vitest can start esbuild, the browser smoke test runs, and Supabase CLI/Docker are available.

## Next bounded slice

Resolve the local toolchain prerequisites and rerun all gates. Then begin Task 2: company context, authentication, settings, and rights, starting with server-side identity and scope tests.
