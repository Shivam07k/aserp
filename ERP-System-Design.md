# ERP System Design

**Status:** Approved design; review amendments recorded 31 December 2026  
**Source:** User-provided “Simple ERP: Master Build Specification” (31 December 2026)  
**Product direction:** India-first, globally extensible; no production or BOM in version 1

## Intent

Turn the supplied feature specification into a buildable plan for a small-business ERP that is accurate, auditable, configurable, and understandable to both developers and AI coding tools. Users should enter business data once, follow its links from source document through stock and accounting to reports, and adapt routine settings without code changes.

## Goals

- Deliver a coherent, modular v1 for Indian trading businesses: masters, stock, sales, purchases, GST, accounting, reports, users/rights, settings, and print/export.
- Make changeable business policy data-driven: document types, numbering, tax rates, ledger mappings, approval rules, fields, views, templates, and permissions.
- Preserve traceability, balanced books, stock integrity, historical snapshots, and safe corrections across every linked module.
- Make data import/export and familiar workflows practical for users of Tally, SAP, and Dynamics AX without claiming format or legal compatibility that has not been verified.
- Give each phase testable entry and exit criteria, with dependency order and cross-module acceptance scenarios.

## Non-goals and explicit v1 boundaries

- No manufacturing, BOM, production orders, work-in-progress, or production costing.
- No payroll, POS, multi-currency accounting, multi-company tenancy in one database, or native mobile app.
- No automatic government portal/API submission in the first release; e-invoice/e-way bill integration is a later, separately verified phase.
- No user-authored code, arbitrary SQL, `eval`, or unconstrained formula execution as a way to make configuration “flexible.”
- No promise of universal “Tally/SAP/AX format.” Product references guide migration and workflow decisions only.

The original specification says “trading or manufacturing” in its goal but excludes manufacturing/BOM from v1. This design resolves that as **trading v1, with no manufacturing feature paths**. Job-work stock custody may be included only as non-manufacturing stock sent to and returned from a party; processing into a different item is out of scope.

## Approaches considered

1. **India-first, globally extensible — selected.** Build India GST and INR business workflows first. Isolate jurisdiction-specific tax, fiscal calendar, numbering, locale, and print behavior behind versioned configuration and service boundaries. This supports a focused v1 without baking those assumptions into every module.
2. **Multi-country localization in v1.** Build tax/accounting/localization profiles for several jurisdictions up front. This increases discovery, legal validation, and testing substantially and is not supported by the supplied requirements.
3. **Replicate named ERP workflows.** Copy product-specific screens or behaviors from Tally, SAP, or Dynamics AX. This risks incompatible assumptions and does not define a reliable scope; use them only as references for user workflows, migration mappings, and terminology.

## Product and architecture decisions

- Use the supplied React/TypeScript, Node/TypeScript, PostgreSQL/Supabase, and Render deployment direction unless later technical validation finds a concrete blocker.
- Keep each company isolated as specified for v1. Model the company context explicitly so a later multi-company service does not require embedding company IDs as constants or reworking every API contract.
- The browser is for presentation and input. The server and database enforce authorization, validation, transaction boundaries, numbering, tax calculations, stock movement, and accounting posting.
- Use exact decimal database types for quantities and money; use explicit rounding policies and tests. Never use binary floating-point for posted values.
- Treat configuration as typed, validated, scoped, versioned data with defaults, effective dates where relevant, audit history, and controlled impact. Store defaults as seed/configuration data; do not make behavior depend on a hidden code default when a setting is required.
- Keep non-configurable invariants in code: balanced journals, referential integrity, authorization, immutable posted history, and safe formula evaluation. “Nothing hardcoded” means business policy is configurable, not that core controls are editable away.
- Use migrations for schema changes. Runtime custom fields live in typed metadata plus JSON values, not ad hoc schema mutation. Only approved report data sources and safe expressions are available to user-configured views.
- Represent each posted operation as an atomic, idempotent command with an explicit result, audit event, and source/target links. Database constraints and locking protect concurrent numbering and stock checks.
- Use effective-dated jurisdiction/tax policy providers. The v1 provider implements verified India rules; adding a country requires a reviewed localization package and jurisdiction-specific acceptance suite.

## Module boundaries and core lifecycle

1. **Platform and company setup:** authentication, company profile, financial years, locales, settings, numbering, configuration version, roles and rights.
2. **Masters:** items, categories, units, HSN/tax tables, parties and addresses, godowns, transporters, account groups, ledgers, and mappings.
3. **Stock documents:** opening stock, inward, outward, transfers, adjustments, returns, and optional party-custody/job-work movements. These alone create stock ledger movements.
4. **Commercial documents:** sales/purchase bills and credit/debit notes, including direct-bill flows that atomically create their linked stock document when required. Service lines do not move stock.
5. **Accounting:** voucher journals, bill references, allocations, receipts/payments, and period locks. Posted account-impacting documents create balanced journal entries through configured mappings.
6. **Reporting and user experience:** registers, drill-down reports, dashboard, saved views, print/export, audit, import, and alerts. Reports consume authorized server-side data sources and link to source records.

Every document has a stable ID, configured type, status, version, date, company/fiscal-year context, number-series reference, audit trail, and typed links. Drafts affect neither stock nor books. Posting validates all linked effects and commits them together. Posted records are corrected through controlled reversal/repost or cancellation, never silent deletion. Linked downstream activity blocks unsafe cancellation until dependent effects are reversed in dependency order.

At posting time, snapshot legally or financially material party, address, item description, HSN, tax treatment, and rate data so later master edits cannot rewrite history. A source line tracks cumulative billed/returned quantity, with transactional checks preventing overbilling, over-return, or over-allocation.

## Cross-module invariants to carry into the build plan

- Stock movement and commercial billing are separate ledgers. A bill does not independently move stock; a direct stock bill creates its linked stock operation in the same transaction.
- Account posting is separate from physical stock movement. Any receipt, bill, note, adjustment, or reversal that affects books produces a balanced, traceable journal.
- Every derived value must be reproducible from dated inputs and a named/versioned policy: tax, rounding, stock cost, due date, numbering, and report totals.
- Backdated stock changes recalculate affected valuation in deterministic date/sequence order and cannot bypass negative-stock policy or period locks.
- A bill, note, voucher, or stock transaction cannot be changed in a way that invalidates allocations, downstream documents, a closed period, an issued IRN, or previously consumed quantity.
- Field-level access restrictions apply at the API boundary and therefore also to search, dashboard, print, exports, and calculated columns.
- Import is preview/validate/commit, with row-level errors, duplicate handling, idempotency strategy, and an audit record. Never partially post a financial import without a clear per-row transaction outcome.
- Report filters, grouping, totals, column order, and exports share one server-side query definition so screen and export results reconcile.
- All dates and time-sensitive defaults use the company’s configured timezone; India v1 defaults to Asia/Kolkata. Store business dates separately from timestamps.

## Primary risks requiring explicit plan gates

- **Accounting and inventory valuation:** define and independently verify purchase accrual/received-not-billed treatment, sales cost recognition, returns, charges, ineligible tax capitalization, and financial statement formulas before implementing reports.
- **GST correctness:** validate place-of-supply, price slabs, effective dates, returns, reverse charge, exempt/ineligible input tax, rounding, and document-number constraints against current official sources before release; legal rules must not be inferred from examples alone.
- **Backdating and concurrency:** prove that row locking, idempotency, numbering, bill allocations, and weighted-average recalculation remain correct with overlapping operations.
- **Configuration safety:** define schema, defaults, validation, scope precedence, versioning, rollback, and audit semantics before making settings dynamically editable.
- **Data isolation and rights:** verify private-schema/API access, server-side row and field filtering, role changes, disabled users, exports, storage, and backups with adversarial acceptance cases.
- **Scope growth:** do not begin multi-country localization, manufacturing, or government API integrations until separately scoped and approved.

## What remains for the detailed implementation plan

The build plan will turn these decisions into ordered phases, module deliverables, data/linkage definitions, scenario matrices, migration and deployment steps, and measurable exit criteria. It must include a traceability matrix from each source requirement to an owning module and tests; resolve conflicting source requirements as recorded decisions; and mark legal or product assumptions for verification rather than presenting them as confirmed facts.

## Version 1 scope calls

These calls close the material planning questions raised during the independent builder check:

- **Accounting and inventory:** use moving weighted-average cost. Purchase bill value updates its source inward cost using ex-tax value, allocated charges, and ineligible input tax. Sales cost is derived from the stock issue cost. Received-not-billed stock and its accrual are reported separately. Returns linked to an original sale use original issue cost; unlinked returns use current average cost. Verify all financial statement formulas and examples as a dedicated accounting gate before release.
- **GST:** v1 implements the India cases listed in the source: intra-/inter-state, place of supply, SEZ/export supply types, effective-dated HSN rates and price slabs, eligible/ineligible ITC, reverse charge, returns, and document-number rules. TDS/TCS remain configurable and off by default. Validate rate limits, thresholds, return classifications, and statutory constraints against current official sources; examples in this plan are not legal authority.
- **Inventory tracking:** lot tracking is optional and off by default. Serial numbers and expiry-date tracking are not in v1. Negative stock is blocked by default; Warn and Allow are explicit company settings. Stock movement and recalculation must be tested for every supported setting.
- **Approval and correction:** approvals are optional per document type and off by default. The existing Add/Edit/Cancel/Approve rights govern actions; cancellation requires a reason, numbers are not reused, and linked downstream transactions must be reversed first. No additional amount-based approval thresholds are assumed.
- **Periods and backdating:** financial years default to April–March and are configurable; closed years/lock dates prevent posting or editing. Backdating defaults to seven days. An authorized backdated correction recalculates affected stock valuation from its effective date and records the before/after state.
- **Opening and migration:** v1 includes Excel templates for masters, opening stock, opening balances, and outstanding bill references, plus a controlled cutover/reconciliation checklist. Historical conversion from Tally, SAP, or Dynamics AX is not included in v1; mappings or conversion tooling for a named source require a separate scope.
- **Company tax identity:** one GST registration per company in v1, matching the supplied company/master model. Multiple GSTINs or branch-level registrations are reserved for a later localization/organization design.
- **Rounding:** store configured precision for quantities, rates, and money, and make line-tax, invoice-total, and round-off policies explicit and effective-dated. The supplied defaults (quantity 3 decimals, rate 4, amount 2, nearest-rupee invoice rounding) are seed values subject to statutory verification.
- **Receivables/payables:** support bill-wise, partial, advance, and on-account receipt/payment allocation, with manual allocation and optional oldest-first allocation. Prevent over-allocation; record each allocation and make reversal/cancellation restore balances atomically.
- **Rights:** use the supplied roles and screen/report/field/data rights as starting templates, not immutable policy. Field restrictions are enforced server-side across all response and export paths. The plan will include a launch rights matrix and tests for each restricted field/action.

## Review Amendments and Build Gates

- **Trusted database identity:** API middleware verifies the Supabase token, maps its subject to an active ERP user, and sets user/company/request identity with transaction-local database context for one transaction. Database functions reject absent context, do not accept actor/company identity from command JSON, and run only through an allowlisted API database role. Pooled-connection reuse, forged context fields, and cross-company IDs are explicit tests.
- **Configuration revision behavior:** settings, rights, and policies have immutable revisions and audit records. Posted documents store the resolved revision and tax-rule IDs. Drafts re-resolve against the active effective-dated policy on the next save/post; any total/tax difference is shown and requires explicit confirmation. Rollback publishes a new revision; it never rewrites posted history.
- **Accounting/stock approval gate:** before accounting or commercial posting is implemented, the business/accounting owner approves the event-to-stock/journal/report matrix in `ERP-Implementation-Plan.md`. The matrix covers GRNI, landed cost, party custody, direct-vs-linked documents, returns, adjustments, reversals, and the stock-derived P&L formula.
- **Period close:** implement Open/Closing/Closed financial periods. Closing reconciles trial balance, stock valuation, GRNI, receivables/payables, bank reconciliation, and GST report totals. Reopening requires a dedicated right, reason, and audit record. V1 does not create an automatic year-end closing journal; retained profit is derived from P&L.
- **Recovery objectives:** before production, the business owner approves measurable RPO, RTO, and backup-retention targets. Database and private-file backups are encrypted and separately stored; release requires a restore drill that verifies data, files, authentication, and reports.
- **Future compatibility:** v1 remains one company, one GST registration, one base currency (INR), India GST, and no named-ERP historical migration. Keep jurisdiction, registration, currency, timezone, and fiscal calendar explicit so later work can be scoped as a schema migration; this does not imply multi-country, multi-GSTIN, or multi-currency support today.
