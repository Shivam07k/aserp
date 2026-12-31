---
kind: design
role: elephant
id: task-2-session-20261231-r2
created: 2026-12-31T15:50:00+05:30
canonical_model: rensin-2026-egm
---

## Problem

Goal: Build only the first Task 2 session slice: verified bearer identity, fresh active ERP user resolution, one authorized company context, and `GET /api/v1/session`.

Bedrock: Identity derives from a verified token; disabled users and invalid company scope fail; request JSON never supplies trusted actor/company identity.

Inherited: API-mediated browser access, server authorization, explicit company context, and response redaction are inherited constraints. This slice does not claim the full security system.

Hard constraint: No settings/rights UI, login UI, business tables, migrations, database access, transaction wrapper, secrets, production auth, or detailed rights enforcement. The database identity/pooled-connection boundary is a named follow-on slice and is not silently implemented here.

## Technical Plan

Use in-memory injected boundaries only: `TokenVerifier.verify(token): Promise<VerifiedToken>`, `ErpUserResolver.resolveFresh(subject): Promise<ActiveUser | null>`, `CompanyContextResolver.resolveSingle(user): Promise<CompanyContext | null>`, and `RightsVersionProvider.current(): string`. `VerifiedToken` contains only verified subject and an invalid/expired distinction. `ActiveUser` is `{ id, username, displayName, active }`. `CompanyContext` is `{ id, name, jurisdictionCode, baseCurrencyCode, timezone, financialYearProfile, taxRegistrationId }`. User status is resolved fresh on every request; no cache is allowed. A user resolving to zero or more than one active company is `COMPANY_SCOPE_INVALID` in this slice.

There is no client company selector in this slice. Any company ID in JSON, query, route, or request header is ignored for identity and a cross-company attempt is rejected by the resolver test. The successful response is exactly `{ user: { id, username, displayName }, company: { id, name, jurisdictionCode, baseCurrencyCode, timezone, financialYearProfile, taxRegistrationId }, rightsVersion: string }`; the default fake provider returns `"0"`. It contains no token, claims, secrets, database fields, or adapter details.

Accept exactly one case-insensitive `Authorization: Bearer <non-whitespace-token>` header. Missing header maps to 401 `AUTH_REQUIRED`; wrong scheme, duplicate header, empty token, or extra token segments map to 401 `TOKEN_MALFORMED`; verifier invalid/expired results map to 401 `TOKEN_INVALID`/`TOKEN_EXPIRED`; unknown user maps to 401 `USER_NOT_FOUND`; inactive user maps to 403 `USER_DISABLED`; company resolver failure maps to 403 `COMPANY_SCOPE_INVALID`. Every error is exactly `{ error: { code, message, requestId } }`, with safe fixed messages and no details. `/health` remains unauthenticated and unchanged.

## Alternatives

1. Client-supplied company identity is rejected; this slice has one resolver-selected company and no multi-company UI.
2. Cached user status is rejected because a disable must take effect on the next request.
3. Database access is deferred rather than simulated; the next database-backed slice will add transaction-local identity, allowlisted functions, and pooled-connection tests.

## Detailed Implementation

Create `api/src/auth/types.ts`, `api/src/auth/auth-errors.ts`, `api/src/auth/verify-token.ts`, `api/src/auth/auth-middleware.ts`, `api/src/modules/session/routes.ts`, and focused tests. Extend `createApp()` with injected auth dependencies and mount `/api/v1/session`; preserve `/health`. Use in-memory fakes only. Cover exact success/error JSON, all credential cases, fresh disabled-user behavior, one-company scope, forged identity/scope, request IDs, redaction, repeated principals, and health. Do not add the deferred database, settings, rights, or login work.

Goal: End with a stable, redacted, database-independent session contract whose identity semantics are ready for the later database-backed authorization slice.

## References

- ERP-Implementation-Plan.md
- ERP-System-Design.md
