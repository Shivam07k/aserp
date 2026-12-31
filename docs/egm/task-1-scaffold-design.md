---
kind: design
role: elephant
id: task-1-scaffold-20261231-r2
created: 2026-12-31T15:00:00+05:30
canonical_model: rensin-2026-egm
---

## Problem

Goal: Create the first runnable ERP slice: a root TypeScript workspace with API, web, Supabase local-test scaffolding, and executable gates.

Bedrock: The plan requires a health endpoint and web shell before domain modules, and later modules depend on repeatable lint, typecheck, unit, database, and E2E commands.

Inherited: The approved design specifies React/Vite, Node/TypeScript/Express, PostgreSQL/Supabase, Vitest/React Testing Library/pgTAP/Playwright, and API-mediated browser access to ERP data.

Hard constraint: No business behavior, secrets, deployment, fake database guarantees, or domain tables. Health is exactly `{ status: "ok" }`; scaffold readiness is not domain or production proof.

## Technical Plan

Use npm workspaces on Node 22 LTS with npm 10 and committed `package-lock.json`; set root `engines` to `node: >=22 <23`, `npm: >=10 <11`, and `packageManager: npm@10`. Workspaces are root, `api`, `web`, and `tests/e2e`. ESLint uses a root flat config; strict TypeScript configs cover source, tests, and Vite config; Vitest uses jsdom; Playwright runs a real shell test.

`api/src/app.ts` exports `createApp()` without listening; `server.ts` owns listen/shutdown. `api/src/app.test.ts` starts the app on an ephemeral Node HTTP port and uses fetch, asserting 200, JSON content type, exact `{status:"ok"}`, and no extra keys. `web/src/App.tsx` exports `App`; `main.tsx` only mounts it; `web/src/main.test.tsx` asserts the exact accessible heading `ERP application shell`.

Root scripts use explicit `&&` aggregation so failures propagate: `lint` runs `npm run lint --workspace api && npm run lint --workspace web && npm run lint --workspace tests/e2e`; `typecheck` runs the corresponding three workspace commands; `test` runs API then web tests; `test:e2e` runs `npm run test --workspace tests/e2e`. No `--if-present` or silent skipping is allowed. Playwright uses `webServer.command: npm run dev --workspace web -- --host 127.0.0.1`, URL `http://127.0.0.1:4173`, `reuseExistingServer: false`, and `tests/e2e/scaffold.spec.ts` visits `/` and asserts the heading.

The Supabase gate has a documented preflight: run `supabase --version` and `docker info`; if either fails, classify `supabase test db` as BLOCKED_EXTERNAL_PREREQUISITE and do not report it passed. If both pass, run `supabase test db` against `supabase/tests/scaffold.test.sql`, which contains only a pgTAP harness assertion and no domain schema. `supabase/seed.sql` is empty and `supabase/migrations/.gitkeep` is only a directory placeholder.

## Alternatives

1. Node HTTP/fetch avoids an unlisted HTTP test dependency while testing the real API boundary.
2. A real browser smoke journey is more honest than an empty E2E suite.
3. A pgTAP harness assertion is safer than adding domain migrations before Task 2.

## Detailed Implementation

Create only: `package.json`, `package-lock.json`, `tsconfig.base.json`, `eslint.config.mjs`, `.gitignore`, `.env.example`, `api/package.json`, `api/tsconfig.json`, `api/src/app.ts`, `api/src/server.ts`, `api/src/app.test.ts`, `web/package.json`, `web/tsconfig.json`, `web/vite.config.ts`, `web/index.html`, `web/src/App.tsx`, `web/src/main.tsx`, `web/src/main.test.tsx`, `web/src/test/setup.ts`, `tests/e2e/package.json`, `tests/e2e/playwright.config.ts`, `tests/e2e/scaffold.spec.ts`, `supabase/config.toml`, `supabase/migrations/.gitkeep`, `supabase/tests/scaffold.test.sql`, and `supabase/seed.sql`. Use only direct infrastructure dependencies for the named stack and necessary type packages/plugins.

Write unit tests first with minimum manifests/configuration, run them, and record missing-module failure evidence in the handoff; then implement. API/web/E2E expose `lint`, `typecheck` where applicable, and `test`; root scripts use the exact explicit aggregation above. `.env.example` has safe placeholders only. Do not add auth, domain routes/tables/migrations, database access from `/health`, deployment resources, or placeholder business screens. Task 1 proves only package separation, database-independent health, shell rendering, and command entry points.

Goal: End with reproducible API, web, lint, typecheck, unit, and browser smoke gates passing, with Supabase either genuinely passing or explicitly blocked.

## References

- ERP-Implementation-Plan.md
- ERP-System-Design.md
