# ERP v1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:subagent-driven-development` (recommended) or `superpowers:executing-plans` to implement this plan task-by-task. Each task ends with independently runnable tests. Do not start a later task until its dependencies pass.

**Goal:** Build a reliable, configurable, India-first trading ERP for masters, stock, GST billing, double-entry accounts, reporting, access control, and document output, with traceable links from source entry to stock, books, and reports.

**Architecture:** React is a presentation client; a TypeScript API authenticates users, enforces rights, validates commands, and calls transactional PostgreSQL functions in the private `erp` schema. PostgreSQL owns document numbering, posting, stock, tax snapshots, and accounting effects; company policy is validated configuration, while accounting/security/data-integrity invariants remain non-editable code.

**Tech Stack:** React, Vite, TypeScript, React Router, TanStack Query, Zustand, Material UI, AG Grid Community, Chart.js; Node.js LTS, Express, TypeScript, `pg`; Supabase Postgres/Auth/Storage/Realtime; pdfmake, ExcelJS; Vitest, pgTAP, React Testing Library, and Playwright.

**Spec:** `ERP-System-Design.md` (approved design and scope decisions; includes the source-spec summary).

## Global Constraints

- One Supabase project per company; all application tables and functions live in private schema `erp`.
- Browser uses the API for business operations; it never calculates final stock, tax, journal postings, or authorization and never reads ERP tables directly.
- Save, post, cancel, numbering, stock, and accounting operations execute in PostgreSQL transactions and return explicit JSON results.
- Use `numeric`, never binary floating point, for money, quantity, rates, taxes, and costs.
- Document status is Draft, Posted, or Cancelled; drafts affect neither stock nor books; numbers are assigned at posting and never reused.
- Posted documents are corrected by controlled reversal/repost or cancellation with a reason; never silently deleted.
- All business settings, numbering, tax rates, ledger mappings, document types, custom fields, view definitions, print layouts, and rights are typed, validated, auditable configuration.
- Keep core invariants in code: balanced journals, authorization, valid relationships, immutable audit history, safe expression evaluation, and transactional limits.
- Quantity, rate, and amount seed precision is 3, 4, and 2 decimals respectively; user-configurable precision and rounding are validated against applicable official rules.
- Fiscal year defaults to April–March; India v1 business-timezone default is `Asia/Kolkata`; business dates are distinct from timestamps.
- India GST is the only v1 tax localization; verify all statutory thresholds, formats, and calculations against current official sources before release.
- No production, BOM, payroll, POS, multi-currency accounting, multi-company tenancy, serial/expiry tracking, or native mobile app in v1.
- Historical conversion from Tally, SAP, or Dynamics AX is not in v1; support template imports, opening balances, opening stock, and outstanding bill references.
- Tally, SAP, and Dynamics AX are workflow/migration references, not universal file formats or a claim of compatibility.
- All server queries and exports are paginated/filtered/authorized; screen and export use the same report definition.
- Every table has foreign keys and audit metadata where applicable; every write has an actor, a version/concurrency check, and a traceable source.
- Revoke direct table access and function execution from `public`, `anon`, and `authenticated`; expose only allowlisted database functions to the API's restricted database role. Use a fixed `search_path` for privileged functions and test that request JSON cannot spoof actor identity.

## Review Focus

1. **Concurrent posting/number assignment:** two requests for the same series or stock item must not duplicate numbers, oversell stock, or double-post. Test in Tasks 4, 5, and 8 with two simultaneous database sessions.
2. **Backdated movement, returns, and linked billing:** recalculation must preserve chronological moving-average cost, pending source quantity, and downstream links. Test in Tasks 5 and 8 using dated purchase/sale/return/outward fixtures.
3. **Tax boundaries and rounding:** effective-date changes, price slabs, place of supply, decimal precision, and line-vs-document rounding must yield the configured result, with unsupported combinations rejected. Test in Tasks 6 and 8.
4. **Authorization leakage:** restricted fields and rows must be absent from API payloads, searches, dashboards, prints, and exports—not merely hidden by the UI. Test in Tasks 2, 10, and 12.
5. **Invalid or stale configuration/imports:** invalid formulas, unknown tax codes, duplicate master identifiers, stale document versions, and partially invalid import files must produce actionable errors without partial posting. Test in Tasks 2, 3, 4, and 11.

---

## Program Decomposition

This is one program-level plan, not one large implementation change. Execute the following module tasks in order; each produces a testable increment. The final acceptance suite exercises the complete flow. Keep the approved design document beside this plan when handing it to an implementation agent.

## Corrected implementation phase order

The numbered tasks remain the source of truth, but one dependency is split explicitly so reports never depend on an unbuilt expression engine:

1. Tasks 1–9: scaffold, platform, masters, document lifecycle, stock, GST, accounting, commercial documents, and vouchers.
2. Task 11A: implement and test the safe expression AST/parser/evaluator and import validation contracts only. No report or custom-field UI is included in 11A.
3. Task 10: implement reports, saved views, drill-down, and export parity using the already-tested 11A AST.
4. Task 11B: implement metadata-driven custom fields, controlled imports, templates, and cutover workflows.
5. Task 12: implement print/PDF/XLSX and dashboard workflows over the completed report/custom-field contracts.
6. Task 13: run release, security, performance, backup/restore, and deployment gates.

This ordering resolves the prior circular dependency: Task 10 may consume the AST only after Task 11A is complete; Task 11B remains the later feature task.

## Repository File Map

Create these responsibility boundaries. Keep module SQL, API, UI, and tests together by domain; shared transaction and authorization logic must not be duplicated.

| Path | Responsibility |
|---|---|
| `api/src/app.ts`, `api/src/server.ts` | Express composition, health endpoint, startup/shutdown |
| `api/src/auth/` | JWT verification, user context, rights and field filtering |
| `api/src/db/` | `pg` pool, transaction/RPC invocation, typed database results |
| `api/src/modules/<domain>/` | Domain routes, schemas, services, and focused tests |
| `web/src/app/` | Router, authenticated shell, global query client |
| `web/src/features/<domain>/` | Domain screens, forms, lists, and tests |
| `web/src/shared/` | API client, common grid, document editor primitives, error display |
| `supabase/migrations/` | Ordered, immutable schema/function/view migrations |
| `supabase/tests/` | pgTAP constraints, posting, concurrency, and report tests |
| `supabase/seed.sql` | Editable seed data and tested default settings only |
| `tests/e2e/` | Full user journeys and cross-module acceptance tests |

Use the common command envelope:

```ts
type CommandResult<T> = {
  data: T;
  warnings: Array<{ code: string; message: string }>;
  links: Array<{ rel: string; id: string; label: string }>;
};
```

For every command, derive actor identity from the verified Supabase token, not request JSON. Require `expectedVersion` on edits to existing drafts. Return stable machine-readable error codes plus safe user messages. Use `POST /api/v1/documents`, `PATCH /api/v1/documents/:id/draft`, `POST /api/v1/documents/:id/post`, and `POST /api/v1/documents/:id/cancel`; vouchers use parallel `/api/v1/vouchers` routes.

## Task 1: Scaffold the application and test gates

**Files:**
- Create: `package.json`, `tsconfig.base.json`, `.gitignore`, `.env.example`
- Create: `api/package.json`, `api/tsconfig.json`, `api/src/app.ts`, `api/src/server.ts`
- Create: `web/package.json`, `web/tsconfig.json`, `web/vite.config.ts`, `web/src/main.tsx`
- Create: `supabase/config.toml`, `supabase/migrations/`, `supabase/tests/`, `supabase/seed.sql`
- Create: `tests/e2e/playwright.config.ts`

**Interfaces:**
- Produces root workspace commands `lint`, `typecheck`, `test`, `test:e2e`; API and web each expose `test` and `typecheck`.
- Produces `GET /health` returning `{ status: "ok" }` without exposing secrets or database details.

- [ ] **Step 1: Add failing API health and web-render smoke tests.** Assert `GET /health` responds 200 with exactly `{ status: "ok" }`; assert the web root renders the application shell.
- [ ] **Step 2: Run the targeted tests and confirm they fail because the app/test harness is not implemented.**
- [ ] **Step 3: Create the workspace, TypeScript configs, API/web entry points, Supabase local config, and Vitest/pgTAP/Playwright scripts.** Add only dependencies named in the approved design and this plan.
- [ ] **Step 4: Run `npm run lint`, `npm run typecheck`, `npm run test`, and `supabase test db`; confirm health/render tests pass and database tests start against local Supabase.**
- [ ] **Step 5: Commit the scaffold as `chore: scaffold erp workspaces and test gates`.**

## Task 2: Company context, authentication, settings, and rights

**Files:**
- Create: `supabase/migrations/0001_platform.sql`, `supabase/migrations/0002_settings_rights.sql`
- Create: `api/src/auth/{verify-token,require-right,field-filter}.ts`
- Create: `api/src/modules/{session,settings,users}/`
- Create: `web/src/features/{login,settings,users}/`
- Test: `api/src/auth/*.test.ts`, `supabase/tests/platform.test.sql`, matching web tests

**Interfaces:**
- `verifyAccessToken(token: string): Promise<VerifiedPrincipal>`
- `requireRight(principal: VerifiedPrincipal, resource: string, action: RightAction): Promise<void>`
- `filterFields<T>(principal: VerifiedPrincipal, resource: string, rows: T[]): T[]`
- `GET /api/v1/session`, `GET /api/v1/settings`, `PATCH /api/v1/settings/:key`

- [ ] **Step 1: Write tests for invalid/expired JWT rejection, disabled-user rejection on the next request, role-over-company and user-over-role setting precedence, View/Add/Edit/Cancel/Approve/Print/Export rights, field suppression in API JSON, godown/own-entry restrictions, configured back-date/discount limits, and the invariant that the last Admin cannot be disabled or demoted.**
- [ ] **Step 2: Run `npm --workspace api test -- src/auth` and `supabase test db`; confirm the new cases fail.**
- [ ] **Step 3: Add company, financial-year, user, role, permission, field-rule, user-godown, typed setting, and `config_version` tables.** Seed Admin, Manager, Sales, Store, Accounts, Viewer as editable templates. Seed company, numbering, stock, entry, sales, GST, accounts, display, and system settings as data, not code branches. Each setting has key, scope, type, label, help, validation, and UI-control metadata.
- [ ] **Step 4: Implement token verification, request-level rights checks, godown/own-entry filtering, back-date/discount enforcement, settings precedence/validation, server-side field filtering, and config-version broadcast plus 60-second fallback check.** Realtime messages contain only the new version number. Support username sign-in for users without email through an internal identity mapping. `withPrincipalTransaction(principal, fn)` begins a DB transaction, sets verified `user_id`, `company_id`, and request ID with transaction-local `SET LOCAL`, invokes only allowlisted functions, then commits/rolls back before returning the pooled connection. Functions reject missing context and never accept actor/company identity from `p_command`; privileged functions use a fixed `search_path`, and the API DB role has no direct table DML.
- [ ] **Step 4a: Add security tests for forged actor/company fields, absent context, cross-company IDs, and pooled-connection reuse after both success and failure.** Confirm a subsequent request never inherits the prior principal and the API role cannot read/write tables directly.
- [ ] **Step 4b: Define configuration lifecycle.** Every policy/settings/rights/schema change writes an immutable revision and audit event and increments `config_version`. Posted documents persist the resolved policy revision and tax-rule IDs. Drafts re-resolve against the active effective-dated policy on next save/post; if totals or tax change, return a diff and require explicit user confirmation before posting. Roll back by publishing a new revision, never by rewriting history.
- [ ] **Step 4c: Include `jurisdiction_code`, `base_currency_code` (INR in v1), timezone, financial-year profile, and a one-to-one company tax-registration record in company context.** V1 enforces one GST registration and one currency; documents retain those context IDs/codes so later localization does not require guessing from current company settings.
- [ ] **Step 5: Add settings/users UI with validation, audit history, and live rights refresh; run the task tests and confirm restricted fields are absent from API payloads.**
- [ ] **Step 6: Commit as `feat: add company settings and server-enforced access`.**

## Task 3: Configurable masters and master import

**Files:**
- Create: `supabase/migrations/0003_masters.sql`
- Create: `api/src/modules/masters/{items,parties,addresses,godowns,units,hsn,ledgers,transporters}/`
- Create: `web/src/features/masters/`
- Test: `supabase/tests/masters.test.sql`, API and web master tests

**Interfaces:**
- `GET/POST/PATCH /api/v1/masters/:resource`
- `POST /api/v1/masters/:resource/import/validate`, `POST /api/v1/masters/:resource/import/commit`
- A party is one record with customer/supplier flags; customer and supplier screens are filtered views of that record.

- [ ] **Step 1: Write tests for unique code/name enforcement, inactive-but-not-deletable used masters, party-as-customer-and-supplier, exactly one auto-created ledger per party, address snapshots, GSTIN format/check-digit validation, GSTIN-derived state, barcode search, and second-unit conversion.**
- [ ] **Step 2: Run the targeted API and pgTAP tests; confirm they fail before implementation.**
- [ ] **Step 3: Add units, categories, HSN, effective-dated HSN tax rates, items (code, category, stock/second unit and conversion factor, barcode, purchase/sale rate, MRP, reorder level, stock flag, photo), parties (customer/supplier flags, GST/PAN, contact, credit controls, opening balance), addresses, godowns, transporters, account groups, ledgers, and mappings with foreign keys and required indexes.** Saving a party creates its ledger. Seed one active `Main` godown; enforce one GSTIN/company in v1; one-godown mode hides the godown selector.
- [ ] **Step 4: Implement master CRUD with server validation, quick-create lookup support, deactivation rules, and import validate/commit with row-level errors and duplicate detection.**
- [ ] **Step 5: Build searchable master lists/forms and Excel templates; assert imported valid rows and rejected rows are reported separately without silently dropping errors.**
- [ ] **Step 6: Run targeted tests and commit as `feat: add configurable erp masters`.**

## Task 4: Document types, numbering, audit, and common document lifecycle

**Files:**
- Create: `supabase/migrations/0004_document_core.sql`
- Create: `api/src/modules/documents/{routes,schemas,service,repository}.ts`
- Create: `api/src/modules/numbering/`
- Create: `web/src/shared/documents/{DocumentEditor,DocumentList,DocumentLinks}.tsx`
- Test: `supabase/tests/document_core.test.sql`, API and web document tests

**Interfaces:**
- `erp.save_document(p_command jsonb) returns jsonb`
- `erp.post_document(p_command jsonb) returns jsonb`
- `erp.cancel_document(p_command jsonb) returns jsonb`
- `saveDraft(command: SaveDraftCommand): Promise<CommandResult<DocumentSummary>>`
- `postDocument(id: UUID, expectedVersion: number): Promise<CommandResult<DocumentSummary>>`
- `cancelDocument(id: UUID, reason: string, expectedVersion: number): Promise<CommandResult<DocumentSummary>>`

- [ ] **Step 1: Write tests for draft/no-effects, post/number-assignment, unique series-year-number, invoice number maximum 16 characters and allowed letters/digits/hyphen/slash, version conflict, mandatory cancellation reason, non-reused numbers, audit before/after, approval-required posting, and cancellation blocked by active descendants.**
- [ ] **Step 2: Add a two-session test proving concurrent posts in one number series return distinct numbers and exactly one result per successful command.**
- [ ] **Step 3: Run document-core pgTAP/API tests and confirm the new tests fail.**
- [ ] **Step 4: Add document types, series, headers, lines, charges, audit log, version columns, indexes, and the transaction-safe save/post/cancel functions.** The header stores document type/date/FY/party and posted snapshot/ship-to snapshot/place of supply/godowns/reference/transport/tax/charges/round-off/due date/IRN/parent/cancel reason/custom data. Lines store item snapshot/HSN/unit/optional pieces-or-rolls/quantity/rate/discount/tax/source line/custom data. Document types configure direction, bill created, party requirement, and stock effect. Enforce type flags from configuration; do not hardcode document behavior by UI label.
- [ ] **Step 4a: Define posted-edit correction explicitly.** A posted edit must create a reversal of every affected stock, tax, allocation, and journal effect, then apply the replacement command atomically in one transaction with a new audit revision. It must preserve the original number/history, require a dedicated correction right and reason, reject any quantity reduction already consumed by active downstream documents, and return the downstream blockers. No posted row may be mutated in place.
- [ ] **Step 5: Implement the common keyboard-first editor/list, optimistic version handling, approval affordances, clickable document links, and error/warning display.**
- [ ] **Step 6: Run targeted tests, confirm drafts have no stock/journal rows and stale edits fail explicitly, then commit as `feat: add configurable document lifecycle`.**

## Task 5: Stock ledger, movements, cost valuation, and stock reports

**Files:**
- Create: `supabase/migrations/0005_stock.sql`
- Create: `api/src/modules/stock/{commands,valuation,queries}.ts`
- Create: `api/src/modules/stock/routes.ts`
- Create: `web/src/features/stock/`
- Test: `supabase/tests/stock.test.sql`, API stock tests

**Interfaces:**
- `erp.post_stock_movement(p_command jsonb) returns jsonb`
- `recalculateItemCost(itemId: UUID, fromDate: ISODate): Promise<void>`
- `GET /api/v1/reports/stock/{summary,ledger,valuation,low-stock,ageing}`

- [ ] **Step 1: Write tests for inward/outward, transfer with unchanged item cost, adjustment requiring a reason, opening stock, optional lot tracking, party-custody job-work send/return, linked and unlinked sales returns, original-issue/current-average return costing, and negative-stock Block/Warn/Allow behavior. Assert stock movements alone do not create journal entries.**
- [ ] **Step 2: Add chronological backdated-recalculation tests and concurrent outbound tests; assert stock policy checks balances on the document date and later dates, and an outbound cannot produce duplicate or negative quantities under Block policy. Load-test a long movement history and record lock duration and p95 recalculation time.**
- [ ] **Step 3: Run stock pgTAP/API tests and confirm the new tests fail.**
- [ ] **Step 4: Add stock ledger movements with item, location, party, effective date/sequence, lot, in/out quantity, rate, average cost, and source document/line.** Use moving weighted average; an inward after zero/negative stock resets the average to the inward rate under the configured Allow policy.
- [ ] **Step 5: Implement inward, outward, transfer, adjustment, opening, and job-work custody commands; recalculate from the earliest changed date on backdated edit/cancel.** Exclude serial and expiry tracking.
- [ ] **Step 6: Implement authorized server-side stock summaries, ledger, valuation, low-stock, non-moving, ageing, and stock-at-party queries; assert every result drills down to its source document.**
- [ ] **Step 7: Run targeted tests and commit as `feat: add stock ledger and valuation`.**

## Task 6: India GST calculation service

**Files:**
- Create: `supabase/migrations/0006_tax.sql`
- Create: `api/src/modules/tax/{types,india-provider,service,validate}.ts`
- Create: `api/src/modules/tax/routes.ts`
- Create: `web/src/features/settings/tax/`
- Test: `supabase/tests/tax.test.sql`, `api/src/modules/tax/*.test.ts`

**Interfaces:**
- `calculateTax(input: TaxInput): TaxResult`
- `TaxInput` includes company state, place-of-supply state, supply type, document date, HSN/SAC, taxable value, price-slab value, ITC eligibility, and charge allocation.
- `TaxResult` returns effective rate/version, taxable base, CGST/SGST/UTGST/IGST/cess, rounding delta, and a stable reason code.

- [ ] **Step 1: Build table-driven tests for same-state CGST+SGST/UTGST, other-state IGST, effective-from date selection, price slab selection, third-party ship-to place of supply, authorized override, SEZ/export supply types, composition/unregistered treatment, ineligible ITC capitalization, reverse charge, and taxable-charge allocation.**
- [ ] **Step 2: Add tests at decimal boundaries for line-level rounding, invoice-level rounding, nearest-rupee setting, and configured round-off ledger amount.**
- [ ] **Step 3: Run targeted tax tests; confirm unsupported or ambiguous combinations return explicit validation errors rather than a zero-tax success.**
- [ ] **Step 4: Implement the India provider over editable effective-dated HSN tax tables and company policy.** Store the applied rate, rule/version identifier, split, and values on each posted line; do not recompute historical invoices from current settings.
- [ ] **Step 5: Add editable GST settings and a statutory verification checklist for rates, HSN minimum digits, e-way threshold, B2C classification threshold, e-invoice fields, TDS/TCS, and numbering constraints.** Mark unverified items as release blockers, not assumptions.
- [ ] **Step 6: Run tax unit/database tests and commit as `feat: add effective-dated india tax calculation`.**

## Task 7: Double-entry engine, mappings, and financial periods

**Files:**
- Create: `docs/accounting-posting-matrix.md` (business/accounting owner approved before posting implementation)
- Create: `supabase/migrations/0007_accounting_core.sql`
- Create: `api/src/modules/accounting/{journal,mappings,periods,queries}.ts`
- Create: `api/src/modules/accounting/routes.ts`
- Create: `web/src/features/accounts/{ledgers,mappings,periods}/`
- Test: `supabase/tests/accounting_core.test.sql`, API accounting tests

**Interfaces:**
- `erp.post_journal(p_command jsonb) returns jsonb`
- `postBalancedJournal(command: JournalCommand): Promise<JournalResult>`
- `GET /api/v1/reports/accounts/{ledger,day-book,trial-balance}`

- [ ] **Step 1: Complete and get explicit business/accounting-owner approval for `docs/accounting-posting-matrix.md` before implementing any posting code. The approval must resolve partial purchase billing, GRNI quantity/cost replacement, landed-cost differences, received-not-billed period changes, TDS/TCS ledger/timing effects, and reverse-charge debit/credit/tax posting rules. Write tests named `journalRejectsUnbalancedLines`, `openingBalancesReconcileWithOpeningStock`, `closedPeriodRejectsPosting`, `reopenRequiresRightReasonAndAudit`, `partialPurchaseBillingReconcilesGrni`, `reverseChargePostsConfiguredTaxAndAccounts`, `tdsTcsPostsAtConfiguredTrigger`, and the matrix scenarios. Assert stock valuation is sourced from stock ledger, not duplicate stock journal entries.**
- [ ] **Step 2: Run accounting pgTAP/API tests and confirm they fail.**
- [ ] **Step 3: Add chart-of-accounts groups and editable seeded ledgers, mapping rules, journal headers/lines, financial periods with Open/Closing/Closed state and close/reopen actor/time/reason, financial-year locks, and unique source references preventing duplicate posting.**
- [ ] **Step 4: Implement atomic balanced journal posting, opening-balance reconciliation, mapping resolution, reversal entries, and idempotent retries.** Reject a journal with unequal totals or an unmapped posting purpose. Closing a period captures and reconciles trial balance, stock valuation, GRNI, receivables/payables, bank reconciliation, and GST report totals; reopen requires a dedicated right and reason. Retained earnings remain calculated from P&L; do not generate an automatic year-end closing journal in v1.
- [ ] **Step 5: Implement ledger, day book, trial balance, and lock-date screens/queries; test debit/credit totals with exact decimal values.**
- [ ] **Step 6: Run targeted tests and commit as `feat: add accounting ledger and posting engine`.**

## Required Accounting and Stock Effect Matrix

Before implementing Tasks 7–9, create `docs/accounting-posting-matrix.md`, have the business/accounting owner approve it, then encode every row below as database and end-to-end tests. Each row must state the stock quantity/value effect, journal effect, party/bill-reference effect, tax treatment, and reversal behavior. The matrix is the single source of truth for the implementation and report calculations.

| Business event | Stock and ownership | Journal / statement treatment |
|---|---|---|
| Opening stock | Add quantity at the approved opening cost; link each row to its import/source | No stock journal. Reconcile opening stock value plus debit ledger openings to credit ledger openings before posting |
| Goods inward, bill not yet received | Add physical quantity at estimated inward cost; show received-not-billed quantity separately | No journal. Derive GRNI liability from unbilled inward rows for the balance sheet; include the period change in GRNI in the purchase calculation |
| Purchase bill against inward | Do not add quantity a second time; replace estimate with billed landed cost (ex-tax plus allocated charges plus ineligible ITC) | Dr configured purchase/charges/input-tax accounts; Cr supplier. Reduce report-derived GRNI for billed quantity so the liability is not counted twice |
| Direct purchase bill | Create inward and bill atomically; use the same landed-cost rule | Create stock movement and supplier journal in one transaction or neither |
| Sale outward/challan, not billed | Move from godown to customer/party custody; goods remain company-owned and included in closing stock | No journal and no sale recognition |
| Sales invoice against outward | Do not issue stock twice; remove invoiced quantity from company-owned stock | Dr customer; Cr configured sales/charges/output-tax accounts. Recognize cost through the stock-based P&L calculation, not a second stock journal |
| Direct sales invoice | Create outward and invoice atomically; service lines create no stock | Apply the same stock and journal rules as the linked flows in one transaction |
| Linked sales return with goods | Receive goods at original issue cost and link to returned source quantity | Dr configured sales-return/output-tax accounts; Cr customer, subject to the posted note and tax breakdown |
| Unlinked sales return with goods | Receive at current average cost; require return reason and authorization | Post note accounts/tax as configured; retain explicit unlinked-return valuation source |
| Account-only credit/debit note | No stock movement | Post only the configured party, sales/purchase adjustment, tax, discount, or round-off effects |
| Purchase return | Link to original inward/bill, move stock out, and recalculate cost from effective date | Dr supplier; Cr configured purchase-return/input-tax accounts. Verify returned-cost and tax reversal policy against accounting/tax owner before release |
| Transfer | Move quantity between locations; total company-owned quantity/value and cost remain unchanged | No journal |
| Stock adjustment | Change quantity/value only with reason, rights, and audit record | No journal in v1 per source rule; stock-based statements reflect the changed valuation. If a statutory/accounting adjustment is needed, use an explicit configured voucher/note |
| Receipt/payment | No stock movement | Receipt: Dr cash/bank and configured discount/TDS; Cr party. Payment: Dr party; Cr cash/bank. Record bill allocations independently and reversibly |

For v1, compute closing inventory from moving-average stock ledger across company-owned locations, including eligible party custody. Compute reported gross profit using the source formula: **net sales + direct income + closing stock − opening stock − net purchases − direct expenses**. The report must expose its source values and reconcile to stock, GRNI, journals, and outstanding balances. No COGS or inventory journal may be added unless the approved matrix is deliberately revised and all affected reports/tests are changed together.

Minimum matrix tests (use these names or equally explicit equivalents): `goodsReceivedNotBilledCreatesStockAndReportAccrualOnly`, `purchaseBillFromInwardDoesNotDuplicateQuantityOrGrni`, `directPurchaseRollsBackStockAndJournalTogether`, `saleChallanKeepsPartyCustodyInOwnedStock`, `salesInvoiceRemovesOwnedStockWithoutDuplicateJournal`, `linkedSalesReturnRestoresOriginalIssueCost`, `accountOnlyNoteDoesNotMoveStock`, `transferPreservesTotalValue`, `adjustmentRequiresReasonAndDoesNotPostJournal`, and `cancelReversesOnlyAfterDescendants`.

## Task 8: Sales, purchases, returns, and cross-ledger posting

**Files:**
- Create: `supabase/migrations/0008_commercial_documents.sql`
- Create: `api/src/modules/commercial/{sales,purchases,notes,posting}.ts`
- Create: `api/src/modules/commercial/routes.ts`
- Create: `web/src/features/billing/`
- Test: `supabase/tests/commercial.test.sql`, API and Playwright commercial tests

**Interfaces:**
- `erp.post_commercial_document(p_command jsonb) returns jsonb`
- `postCommercialDocument(command: CommercialCommand): Promise<CommandResult<PostedDocument>>`
- `GET /api/v1/documents/:id/links` returns source and downstream links with pending quantities.

- [ ] **Step 1: Write tests named `partialBillingLeavesCorrectPendingQuantity`, `overbillingIsRejected`, `directSaleRollsBackWhenStockOrJournalFails`, `serviceLineDoesNotMoveStock`, `directPurchaseIsAtomic`, and `supplierBillNumberIsUniquePerYear`.**
- [ ] **Step 2: Write tests named `linkedReturnUsesOriginalIssueCost`, `accountOnlyNoteDoesNotMoveStock`, `creditLimitHonorsIgnoreWarnBlock`, `issuedIrnLocksDocument`, `eInvoiceJsonUsesPostedSnapshots`, and `masterEditsDoNotChangePostedSnapshot`.**
- [ ] **Step 3: Assert a failed tax, stock, journal, or mapping validation rolls back the entire direct bill and all linked effects.**
- [ ] **Step 4: Run targeted commercial database/API tests and confirm new cases fail.**
- [ ] **Step 5: Implement sales invoices, purchase bills, credit notes, and debit notes through the common document lifecycle, tax provider, stock commands, and accounting engine.** Preserve source-line references and cumulative billed/returned quantities with transactional locking. Sales debit customer and credit configured sales/charges/output tax; purchases debit configured purchase/charges/input tax and credit supplier; notes reverse the configured account and tax effects. Stock remains a stock-ledger valuation, not a second journal posting.
- [ ] **Step 6: Add pending-challan/inward selection, bill-wise line fill, due-date/party defaults, credit action, and IRN fields.** E-invoice JSON export and manual response fields are in v1; government e-invoice/e-way APIs are not. Task 9 adds the optional received-now voucher in the same transaction.
- [ ] **Step 7: Run tests and commit as `feat: add linked sales purchases and notes`.**

## Task 9: Vouchers, allocations, bank records, and reconciliation

**Files:**
- Create: `supabase/migrations/0009_vouchers.sql`
- Create: `api/src/modules/vouchers/{commands,allocations,reconciliation,queries}.ts`
- Create: `api/src/modules/vouchers/routes.ts`
- Create: `web/src/features/accounts/{vouchers,reconciliation}/`
- Test: `supabase/tests/vouchers.test.sql`, API and web voucher tests

**Interfaces:**
- `erp.post_voucher(p_command jsonb) returns jsonb`
- `allocateVoucher(voucherId: UUID, allocations: AllocationInput[]): Promise<AllocationResult>`
- `GET /api/v1/reports/accounts/{receivables,payables,bank-reconciliation}`

- [ ] **Step 1: Write tests for receipt/payment against one or many bills, partial payment, manual and oldest-first allocation, advances/on-account, credit/debit-note adjustment, over-allocation rejection, cheque/UTR and bank-clearing date, and balanced journal posting.**
- [ ] **Step 2: Write reversal/cancellation tests proving allocations are released exactly once and linked documents cannot be cancelled while active allocation links remain.**
- [ ] **Step 3: Run voucher tests and confirm they fail.**
- [ ] **Step 4: Implement receipt, payment, journal, contra, bill references, allocations, bank instruments, and reconciliation records with transactional locking and stable source links.** Add invoice-posting support for the optional received-now receipt; invoice and receipt must commit or roll back together.
- [ ] **Step 5: Add voucher entry, bill allocation, outstanding ageing, and reconciliation screens; run targeted tests and commit as `feat: add vouchers and bill allocation`.**

## Task 10: Reports, drill-down, saved views, and export parity

**Files:**
- Create: `supabase/migrations/0010_report_views.sql`
- Create: `api/src/modules/reports/{definitions,query,export}.ts`
- Create: `api/src/modules/reports/routes.ts`
- Create: `web/src/features/reports/`
- Test: `supabase/tests/reports.test.sql`, API export tests, web grid tests

**Interfaces:**
- `GET /api/v1/reports/:reportId?from=&to=&filters=&page=&pageSize=`
- `POST /api/v1/reports/:reportId/export` accepts only validated filters and saved-view ID.
- Each report definition returns authorized columns, stable source IDs, query/filter schema, totals, and allowed drill-down target.

- [ ] **Step 1: Write report tests for stock summary by item/category/HSN/godown/lot, ledger/valuation/ageing/non-moving/stock-at-party; inward/outward and pending-to-bill registers; sales/purchase/return registers; ledger/day book/cash/bank/trial balance/P&L/balance sheet; bill-wise ageing; GSTR-1 B2B/B2C/notes/exports/nil-rated/HSN/document-issued sections, GSTR-3B summary, input tax register; audit and number gaps.**
- [ ] **Step 2: Assert identical filters, column order, grouping, totals, and field rights on UI query and Excel/PDF export; assert every figure’s source link resolves to an authorized document.**
- [ ] **Step 3: Run targeted report/database/API tests and confirm they fail.**
- [ ] **Step 4: Implement indexed, server-paged report data sources with server-side totals and no raw user SQL.** GST report rows must retain source document/line references and classification.
- [ ] **Step 5: Add show/hide/move/rename/resize/format columns, filters, sorting, up to three grouping levels, totals, user/role sharing, and default view.** Calculated columns consume only the safe parsed expression AST delivered and tested by Task 11A. Use API-generated exports; do not rely on AG Grid Community's unavailable Enterprise export/grouping/column-tool-panel features.
- [ ] **Step 6: Run export parity and restricted-field tests, then commit as `feat: add authorized reports and saved views`.**

## Task 11: Custom fields, calculated columns, and controlled imports

**Dependency split:** Task 11A is the expression/import-safety foundation required before Task 10. Task 11B is the remaining metadata/UI/cutover work after Task 10.

**Files:**
- Create: `supabase/migrations/0011_custom_fields_imports.sql`
- Create: `api/src/modules/configuration/{custom-fields,expressions}.ts`
- Create: `api/src/modules/imports/{validate,commit,templates}.ts`
- Create: `api/src/modules/imports/routes.ts`
- Create: `web/src/features/settings/{custom-fields,imports}/`
- Test: `supabase/tests/custom_fields.test.sql`, API and web tests

**Interfaces:**
- `validateImport(resource: ImportResource, rows: unknown[]): Promise<ImportPreview>`
- `commitImport(previewId: UUID, idempotencyKey: string): Promise<ImportResult>`
- `evaluateExpression(ast: SafeExpression, row: ReportRow): Decimal | string | boolean | null`

- [ ] **Step 0 (Task 11A): Implement and test `SafeExpression` parsing/evaluation and import preview contracts before Task 10. This slice has no UI and no report-specific behavior; it rejects raw SQL, function injection, unbounded nesting, wrong types, division by zero, unauthorized source fields, duplicate rows, missing required values, and unknown master references.**
- [ ] **Step 1 (Task 11B): Write tests for custom fields on item, party, address, document header, and line; required/default/dropdown/master-lookup validation; visibility in selected form/list surfaces; and source-to-bill custom-data copying. Task 12 tests print/report/export visibility.**
- [ ] **Step 2: Write adversarial formula tests rejecting raw SQL, function injection, unbounded nesting, wrong types, division by zero, and unauthorized source fields.**
- [ ] **Step 3: Write import tests for duplicate rows, missing required values, unknown master references, valid+invalid mixed batches, retry with same idempotency key, and opening balances/opening stock/outstanding-bill cutover.**
- [ ] **Step 4: Run targeted tests and confirm failures before implementation.**
- [ ] **Step 5: Implement metadata-driven custom fields in validated JSONB; never alter SQL tables at runtime. Implement import preview, row errors, duplicate strategy, and idempotent commit with explicit per-row outcomes.**
- [ ] **Step 6: Build custom-field and import UIs/templates; verify imported opening trial balance reconciles before allowing normal posting. Include row-by-row errors and a cutover report for stock, ledgers, outstanding bills, tax balances, and advances. Run tests and commit as `feat: add custom fields and safe imports`.**

## Task 12: Print designer, PDFs, Excel, and dashboard

**Files:**
- Create: `supabase/migrations/0012_print_dashboard.sql`
- Create: `api/src/modules/printing/{render-pdf,render-xlsx,templates}.ts`
- Create: `api/src/modules/dashboard/{queries,layout}.ts`
- Create: `api/src/modules/{printing,dashboard}/routes.ts`
- Create: `web/src/features/{printing,dashboard}/`
- Test: API/PDF/XLSX tests, dashboard query tests, Playwright smoke tests

**Interfaces:**
- `renderDocument(documentId: UUID, templateId?: UUID): Promise<Buffer>`
- `renderReport(reportId: string, request: ReportRequest): Promise<Buffer>`
- `GET /api/v1/dashboard?period=today|week|month|year`
- `PATCH /api/v1/dashboard/layout` saves only widgets allowed for the principal.

- [ ] **Step 1: Write PDF/XLSX tests for Tax Invoice, Delivery Challan, Goods Inward Note, Purchase Bill, Credit/Debit Note, Receipt/Payment Voucher, and Ledger Statement; Indian number format, ₹ font glyph, totals/amount-in-words, tax summary, page breaks, repeated headers, signature/QR placeholders, invoice/challan copies, and exact report filter/column parity.**
- [ ] **Step 2: Write tests for template authorization, hidden-field suppression in generated documents, dashboard period totals, widget rights, refresh timestamp, and pause-on-hidden-tab behavior.**
- [ ] **Step 3: Implement versioned per-document print templates and preview; generate PDFs with pdfmake and formatted Excel with ExcelJS on the API.**
- [ ] **Step 4: Implement dashboard cards for sales/purchases/inward/outward/receipts/payments/receivables/payables/cash-bank/stock/GST estimate; action lists for pending billing, due bills, overdue parties, low stock, and approvals; monthly/top-party/top-item/category charts; per-user layout; links to filtered reports; configurable refresh; and last-updated time. Add global search with the same rights filtering, copy-document, barcode-scan entry, validated private attachments, and responsive tablet layouts. Email PDF and WhatsApp are optional integrations; keep them behind explicit settings and do not send without user action.**
- [ ] **Step 5: Run targeted tests and a Playwright journey for invoice preview/export; verify attachments cannot be fetched without rights; commit as `feat: add print designer and dashboard`.**

## Task 13: Deployment, backup/restore, performance, and release gates

**Files:**
- Create: `render.yaml`, `api/Dockerfile` if required by Render, `.github/workflows/backup.yml` or a Render Cron Job definition, `docs/operations/backup-restore.md`
- Modify: `.env.example`, Supabase migrations/policies, API security middleware
- Create: `tests/e2e/scenarios/core-business-cycle.spec.ts`, `tests/e2e/scenarios/permissions-and-corrections.spec.ts`
- Test: security integration, Playwright, performance scripts, backup restore drill

- [ ] **Step 1: Add end-to-end test fixtures for opening bank/capital 50,000, Cotton Fabric/MTR/5% GST, and same-/other-state parties.**
- [ ] **Step 2: Implement the source-spec acceptance cycle exactly: purchase 100 MTR at 200 (CGST 500, SGST 500, total 21,000, stock 100); interstate sale 40 MTR at 300 (IGST 600, total 12,600, stock 60); receipt 5,000 (customer due 7,600); supplier payment 21,000 (supplier due 0, bank 34,000). Assert trial-balance totals 62,600 per side, closing stock 12,000, gross profit 4,000, and balance sheet 54,600 per side. Independently validate the accounting interpretation before treating these figures as release authority.**
- [ ] **Step 3: Add the remaining source-spec cases: outward 10 not billed (50 in godown, 10 with customer, stock value 12,000, profit unchanged); inward 20 at 200 not billed (70 in godown, received-not-billed 4,000, total stock value 16,000, profit unchanged); outward 100 blocked; invoice cancellation blocked until its receipt allocation is removed.**
- [ ] **Step 4: Add end-to-end tests for two simultaneous saves, backdated edit/cancel, hidden rate absent from all exports, and master edits not changing old prints.**
- [ ] **Step 5: Configure Render static rewrite to `/index.html`, API origin/CORS, Supabase Singapore region, session pooler on port 5432, publishable browser key, server-only secret key, private storage, backups outside Supabase, and documented restore. Enable RLS on every table with no Data API policies; revoke public/anon/authenticated function execution. Never commit secrets; `.env.example` contains names only.**
- [ ] **Step 5a: Before production, have the business owner approve measurable RPO/RTO and retention targets. Encrypt external database and attachment backups, store keys separately, alert on failed jobs, and run a restore drill that verifies database rows, migrations, uploaded files, login, and reports. The approved targets—not a guessed default—are release criteria.**
- [ ] **Step 6: Run the full release gate: `npm run lint`, `npm run typecheck`, `npm run test`, `supabase test db`, `npm run test:e2e`, backup restore drill, and security tests.**
- [ ] **Step 7: Verify 100,000-record item/party search target under 0.5 seconds using the plan’s benchmark fixture; record query plans and p95. Verify common screens open under one second, ordinary saves under one second at the agreed test load, and backdated recalculation under a separately approved SLO. If recalculation is ever asynchronous, expose a pending status, block conflicting item postings, and prevent reports from presenting stale valuation as final. Also verify dashboard refresh and 60-second config fallback.**
- [ ] **Step 8: Commit as `test: add erp release acceptance and operations checks`; do not release with unresolved GST/accounting verification blockers.**

## Module Linkage and Ownership

| Origin | Link / effect | Owner and invariant |
|---|---|---|
| Item category → item → HSN/tax | Defaults flow to entry; posted description/HSN/tax are snapshotted | Masters/Tax; current master edits never rewrite posted lines |
| Party → addresses → outward → sales invoice | Bill-to/ship-to and source line carried forward; part billing allowed | Commercial; pending quantity is source quantity minus billed quantity |
| Supplier → inward → purchase bill | Purchase bill may update source inward cost; part billing allowed | Commercial/Stock; supplier bill number unique per supplier/fiscal year |
| Inward/outward/return/transfer/adjustment/opening | Exactly one stock-ledger movement per posted stock line | Stock; idempotency prevents duplicate movement |
| Direct sales/purchase bill → generated outward/inward | Both documents post or neither posts | Commercial; one atomic transaction |
| Bill/note/voucher → journal lines → ledger reports | Configured mapping; balanced source-linked journal | Accounting; no duplicate source posting |
| Bill reference → receipt/payment allocation | Partial, advance, manual/oldest-first allocation | Vouchers; no over-allocation; reversal frees allocations exactly once |
| Stock/goods at party → valuation/P&L/balance sheet | Weighted average plus goods-in-transit/custody and received-not-billed accrual | Stock/Accounting; value ties to as-of report and source movements |
| Configuration/rights/custom field/template → open clients | Increment config version, broadcast version only, refresh rights/settings | Platform; missed messages recovered by periodic version check |
| Report row → source document and export | Stable source ID, identical filters/totals/rights | Reports; drill-down and export cannot widen access |

## Required Scenario Matrix

Run each scenario as a database/API test; add UI automation for user-visible workflows.

| Area | Scenarios that must pass |
|---|---|
| Lifecycle | draft creates no effects; approval required only when configured; posting assigns number once; stale version rejected; cancellation reason required; cancelled number retained |
| Master data | party can be customer and supplier; duplicate code/name/GSTIN rejected according to policy; used records deactivate but do not delete; quick-create returns linked master |
| Fulfilment | bill one/many challans; partial bill leaves correct pending quantity; overbill/over-return rejected; direct bill and stock document atomic |
| Stock | transfer conserves total quantity/value; adjustment requires reason; one-godown field hidden; optional lot; party custody; Block/Warn/Allow; backdated recalculation; concurrent outbound |
| GST | effective-date rates; price slab; same/different state; third-party ship-to; permitted place-of-supply override; SEZ/export; composition/unregistered; ineligible ITC; reverse charge; charge split; rounding |
| Accounting | all journals balance; mappings required; bill-wise references; advance/on-account; partial allocation; trial balance agrees; locked period blocks writes |
| Correction | return with goods moves stock; account-only note does not; downstream links block cancellation; reverse/repost keeps audit history and reports |
| Security | disabled user rejected next request; row/godown restriction on list and detail; hidden fields removed from API, formula inputs, dashboard, print, and exports |
| Configuration | invalid setting rejected; user > role > company precedence; settings/rights/schema version change refreshes clients; prior posted documents retain applied values |
| Import/export | validate before commit; mixed-row errors explicit; retry idempotent; screen/export filters and totals match; unauthorized columns omitted |
| Operations | backup restores schema, rows, and uploaded files; storage private; CORS limited; login rate-limited; secrets absent from browser bundle/logs |

## Expanded acceptance inventory

The following items are individually named release tests, not implied by a broader scenario:

- Reports: stock summary by item, category, HSN, godown, and lot; stock ledger; valuation; low stock; non-moving; ageing; stock-at-party; inward; outward; pending-to-bill; sales register; purchase register; sales return; purchase return; ledger; day book; cash; bank; trial balance; P&L; balance sheet; receivables ageing; payables ageing; audit trail; number gaps; GSTR-1 B2B, B2C, notes, exports, nil-rated, HSN, and document-issued sections; GSTR-3B summary; input-tax register.
- Entry fields: document date, series, party, billing/shipping addresses, place of supply, godown, reference, due date, item, HSN, unit, quantity, pieces/rolls where configured, rate, discount, tax, charges, round-off, narration, transporter, vehicle, IRN/e-way fields, custom fields, approval state, cancellation reason, and expected version.
- Tax controls: TDS threshold below/at/above boundary, TDS section/rate, TDS posting trigger and reversal; TCS threshold below/at/above boundary, TCS collection trigger and posting; reverse-charge purchase journal/tax treatment; effective-date rate changes; price slabs; rounding; composition/unregistered; SEZ/export; ineligible ITC; third-party ship-to and authorized place-of-supply override.
- Corrections: posted edit with reversal/repost, downstream-consumed quantity blocker, linked receipt/payment allocation blocker, audit before/after snapshots, number retention, idempotent retry, and report reconciliation before and after correction.

## Source Requirement Traceability

The source is the user-provided 22-section master specification summarized in `ERP-System-Design.md`. This matrix maps every source section to the owning implementation task and its verification gate.

| Source section | Owning tasks | Verification |
|---|---|---|
| 0–1. AI build workflow and delivery rules | All tasks | Task checklist, independent test gate, explicit commits and release gates |
| 2–3. Goal, principles, technology, hosting, secrets, database boundary | Tasks 1, 2, 13 | Health/render smoke, private-schema/role tests, deployment and restore checks |
| 4. Status, approvals, precision, FY, locking | Tasks 2, 4, 6, 7 | Settings/rights, document lifecycle, decimal tax, concurrency and period-lock tests |
| 5. Menu and list actions | Tasks 3–12 | Per-module screen tests, report export, copy/print/cancel actions |
| 6. Masters | Task 3 | Master uniqueness, validation, deactivation, quick-create and import tests |
| 7. Transactions and common entry | Tasks 4–9 | Shared editor, stock, commercial, vouchers, linked-document and rollback tests |
| 8. Document links and type flags | Tasks 4, 5, 8, 9 | Linkage table, source-line quantity, click-through and cancellation dependency tests |
| 9. GST | Tasks 6, 8, 10 | Tax cases, statutory verification checklist, invoice and GST register tests |
| 10. Accounts and financial statements | Tasks 7–10, 13 | Balanced journal, mapping, opening reconciliation, P&L/balance sheet and full cycle tests |
| 11. Stock management | Task 5 | Weighted-average, returns, transfers, backdating, negative stock and valuation tests |
| 12. Reports | Task 10 | Register coverage, drill-down, filters, totals and export parity tests |
| 13. Columns, formulas, custom fields, saved views | Tasks 10–11 | Safe expression, permission, field propagation, saved view and export tests |
| 14. On-screen settings | Tasks 2, 6 | Typed setting validation, precedence, effective dates and config-version tests |
| 15. Users, roles, rights, live updates | Tasks 2, 10, 12, 13 | Rights matrix, server-side field removal, live refresh and restricted export tests |
| 16. Dashboard | Task 12 | Metric/action-list, rights, refresh, stale timestamp and drill-down tests |
| 17. Print formats | Task 12 | Per-document PDF/XLSX layout, copy labels, tax totals and field-right tests |
| 18. Database schema | Tasks 2–9, 11–12 | Migrations, foreign-key constraints, numeric precision, indexes and posting tests |
| 19. Speed, security, backup, useful extras | Tasks 2, 12, 13 | Security tests, search/screen/save benchmarks, attachments and restore drill |
| 20. Build order | Tasks 1–13 | Dependency order and independent task test gates |
| 21. Acceptance test | Task 13 | Exact source-spec business cycle and expected balances/stock |
| 22. Version 1 exclusions | `ERP-System-Design.md`, Global Constraints | Scope gate rejects production/BOM and other explicitly excluded work |

## Release Exit Criteria

- Every task test passes, and cross-module scenarios in Task 13 pass against local Supabase/PostgreSQL.
- Trial balance is balanced; P&L and balance sheet reconcile to stock, tax, outstanding bills, and configured mappings.
- The source-spec acceptance numbers are independently checked and pass without manual database edits.
- All GST/legal fields and thresholds used in release have a dated official-source verification record.
- No posting path uses a client-computed tax, number, stock balance, journal amount, or permission decision.
- Restricted fields are absent server-side in every API, report, export, and print path.
- Backup restore has been demonstrated, not merely configured; deployment variables and rollback/restore steps are documented.
- Business owner has approved the production RPO, RTO, and backup-retention targets; the restore drill meets them.
- No manufacturing/BOM, multi-country tax, named-ERP historical migration, or government API integration has entered v1 without a separately approved scope change.

## Future Scale and Localization Guardrails

These are not v1 features; they are constraints that reduce avoidable rewrite without pretending future behavior is already supported.

- Keep company identity, jurisdiction, one v1 tax-registration identity, base-currency code, timezone, and fiscal calendar explicit in the verified request context and posted-document snapshot. Do not scatter `INR`, one GSTIN, `Asia/Kolkata`, or April–March assumptions through domain code.
- Keep tax calculation behind a jurisdiction provider and numbering/rounding behind typed policy interfaces. A future jurisdiction must bring its own effective-dated rules, official-source verification record, fixtures, and reports; never activate an unverified profile by changing a country setting.
- Keep company context at the API boundary and all database access constrained to the configured company, even with one Supabase project per company. Any move to multiple companies per database requires a separately reviewed tenancy/RLS design and cross-company isolation tests.
- Multi-currency later requires transaction currency, exchange-rate date/source, base-currency amounts, realized/unrealized FX, settlement, and reporting semantics. Do not imply that storing `base_currency_code` alone provides multi-currency accounting.
- Multi-GSTIN/branch later requires registration-scoped numbering, tax configuration, addresses, place-of-supply, rights, returns, and reports. The v1 one-to-one tax-registration constraint must be a migration point, not a hardwired column assumption.
- Historical migration from named ERP products requires a separate source mapping, external-ID/idempotency, reconciliation, and audit plan. V1 opening templates do not promise historical report parity.
- Before increasing data volume, benchmark movement recalculation, report exports, attachment backup, and audit growth against the declared production profile. If any calculation is queued, its pending state must be visible and conflicting writes/readouts must not claim final results.
