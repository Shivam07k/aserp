import type { Pool } from 'pg';
import type { LedgerRepository } from '../modules/accounts/ledger-routes.js';
import type { GstRepository } from '../modules/gst/routes.js';

type Db = Pick<Pool, 'query'>;

export function createLedgerRepository(db: Db): LedgerRepository {
  return {
    async list(companyId, query) { const result = await db.query('select l.id, l.code, l.name, l.active, l.account_group_id as "accountGroupId", ag.name as "accountGroupName" from erp.ledger l join erp.account_group ag on ag.id = l.account_group_id where l.company_id = $1 and ($2::text is null or l.code ilike \'%\' || $2 || \'%\' or l.name ilike \'%\' || $2 || \'%\') order by l.name', [companyId, query ?? null]); return result.rows; },
    async create(companyId, input) { const result = await db.query('insert into erp.ledger (company_id, account_group_id, code, name) values ($1, $2, $3, $4) returning id, code, name, active, account_group_id as "accountGroupId"', [companyId, input.accountGroupId, input.code, input.name]); return result.rows[0]; },
  };
}

export function createGstRepository(db: Db): GstRepository {
  return {
    async rates(companyId, hsnId) { const result = await db.query('select id, hsn_id as "hsnId", rate_basis_points as "rateBasisPoints", effective_from as "effectiveFrom", effective_to as "effectiveTo", rule_version as "ruleVersion" from erp.hsn_tax_rate where company_id = $1 and ($2::uuid is null or hsn_id = $2) order by effective_from desc', [companyId, hsnId ?? null]); return result.rows; },
    async saveRate(companyId, input) { if (!Number.isInteger(input.rateBasisPoints) || input.rateBasisPoints < 0) throw new Error('GST rate must be a non-negative integer basis-point value'); const result = await db.query('insert into erp.hsn_tax_rate (company_id, hsn_id, rate_basis_points, effective_from, rule_version) values ($1, $2, $3, $4, $5) returning id, hsn_id as "hsnId", rate_basis_points as "rateBasisPoints", effective_from as "effectiveFrom", rule_version as "ruleVersion"', [companyId, input.hsnId, input.rateBasisPoints, input.effectiveFrom, input.ruleVersion]); return result.rows[0]; },
  };
}
