# Accounting and stock-effect matrix — approval draft

Status: **RELEASE BLOCKER — business/accounting owner approval required**

This document records the decisions that must be approved before production posting functions are treated as authoritative. The implementation may validate balanced journals, but it must not silently choose the unresolved accounting policy below.

| Decision | Proposed v1 rule | Approval required |
|---|---|---|
| Goods inward before supplier bill | Stock is received at estimated cost; no journal; GRNI is report-derived and quantity-linked. | Confirm GRNI liability account/report period treatment. |
| Partial purchase bill | Bill only the pending source quantity; replace estimated cost for billed quantity; cost difference adjusts configured purchase/GRNI treatment without duplicating stock. | Confirm cost-difference account and landed-cost allocation. |
| Purchase bill after multiple inwards | Allocate bill lines to source inward quantities explicitly; reject over-billing; leave remaining GRNI visible. | Confirm allocation order and manual override rights. |
| Reverse charge | Post configured reverse-charge liability and eligible input tax entries from the approved tax rule; preserve rule ID on the document. | Approve exact debit/credit accounts, timing, and ITC eligibility. |
| TDS | Apply only when the configured threshold/section trigger is met; post withholding payable and reduce party settlement. | Approve threshold basis, trigger, rounding, and ledger mapping. |
| TCS | Apply only when the configured threshold/section trigger is met; post collection payable and increase receivable/settlement as configured. | Approve threshold basis, trigger, rounding, and ledger mapping. |
| Stock adjustment | Changes stock ledger only in v1; no journal unless an explicit configured voucher/note is used. | Confirm statutory exception workflow. |
| Posted edit | Reverse affected stock/tax/journal/allocation effects and repost replacement atomically; block reduction below downstream-consumed quantity. | Approve correction rights, reason, and audit/revision behavior. |

Required approval record: approver name/role, decision date, accepted rule revision, and any changed rows. Until recorded, these are not release-authorized posting rules.
