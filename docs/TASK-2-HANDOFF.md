# Task 2 handoff — company context, authentication, settings, and rights

## Implemented in the current build slice

- `GET /api/v1/session` has an injected token verifier, user resolver, company-context resolver, and rights-version provider.
- Authentication failures use stable error codes and request IDs for missing, malformed, invalid, expired, unknown, or disabled credentials.
- Company context is returned explicitly with jurisdiction, currency, timezone, financial-year profile, and tax-registration identity.
- Resource/action authorization primitives cover View, Add, Edit, Cancel, Approve, Print, and Export.
- Server-side field filtering removes fields not allowed by the active policy before API serialization.
- Settings resolution is typed and precedence-aware: user, then role, then company. Invalid winning values are rejected.
- Task 3 master foundations now include GSTIN format/check-digit validation with state derivation, safe second-unit conversion, and import duplicate/required-code reporting.
- Task 4 document-core foundations now validate document numbers, draft dates/lines/discounts, and optimistic version conflicts.
- Cross-module calculation foundations now cover weighted-average stock movement policy, exact-minor-unit balanced journals, and intra-state/inter-state GST splits.
- Supabase migration chain `0001` through `0006` now defines platform context, settings/rights, masters, document lifecycle, stock movements, ledgers/journals, and effective-dated HSN tax rates.

## Deliberately not complete yet

- Supabase tables, migrations, RLS/private schema, and transactional `withPrincipalTransaction`.
- JWT provider integration and username-to-identity mapping.
- Persisted roles, permissions, field rules, godown/own-entry restrictions, settings API, audit revisions, and config-version refresh.
- Login/settings/users UI and deployment configuration.
- Persisted master tables, master CRUD routes, party ledger creation, address snapshots, and Excel import commit.
- Persisted document types/series, transactional save/post/cancel functions, numbering concurrency, audit history, and document UI.
- Stock, GST, accounting, and report persistence, posting transactions, reconciliation, and UI remain to be implemented.
- Migrations have not been applied or pgTAP-verified because the Docker daemon is unavailable.

## Local database status

- PostgreSQL 18 was detected on `127.0.0.1:5432`.
- Database `aserp` was created and verified using the local `postgres` administrator.
- Migrations `0001` through `0006` were applied successfully.
- The `erp` schema currently contains 32 tables.
- The idempotent development seed creates one demo company, FY2026-27, admin user/role, default settings, and the Main godown; it was run twice and remained duplicate-free.
- Settings and master service/route factories now enforce rights before repository access, validate values, preserve user/role/company precedence, separate import validation from commit, and keep deactivation as the correction path for used masters.
- Document save/post/cancel, stock posting, balanced journal posting, and rights-filtered report service/route factories are now defined behind explicit repository contracts.
- GitHub Actions CI and a Render Blueprint are configured for API and web builds with database/Supabase values supplied as deployment secrets.
- The database password was used only for the local command and was not written to the repository.

## Verification status

- Lint and TypeScript compile gates completed successfully after the session/authorization changes.
- Full unit, E2E, and database tests are intentionally deferred until the requested implementation batch is complete.
- Database verification remains blocked until Docker is running; the local Supabase CLI is installed in `node_modules`.
