import type { Pool } from 'pg';
import type { AuthDependencies, CompanyContext, ActiveUser, RightPolicyResolver } from '../auth/types.js';
import type { SettingsRepository } from '../modules/settings/service.js';
import type { MasterRepository, MasterRecord } from '../modules/masters/service.js';
import type { ScopedSettingValue } from '../modules/settings/settings-resolution.js';
import type { DocumentRepository } from '../modules/documents/service.js';
import type { StockRepository } from '../modules/stock/commands.js';
import type { JournalRepository } from '../modules/accounts/service.js';
import type { ReportRepository } from '../modules/reports/service.js';
import type { UserAdminRepository } from '../modules/users/routes.js';
import type { LedgerRepository } from '../modules/accounts/ledger-routes.js';
import type { GstRepository } from '../modules/gst/routes.js';
import { createHmac, timingSafeEqual } from 'node:crypto';
import type { DocumentSummary } from '../modules/documents/schemas.js';
import { AuthError } from '../auth/auth-errors.js';

type Db = Pick<Pool, 'query' | 'connect'>;

export function createLocalAuthDependencies(db: Db): AuthDependencies {
  return {
    tokenVerifier: { verify: async (token) => verifyToken(token) },
    userResolver: { resolveFresh: async (subject): Promise<ActiveUser | null> => {
      const identityClause = process.env.NODE_ENV === 'production' ? 'identity_subject = $1' : 'username = $1 or identity_subject = $1';
      const result = await db.query<{ id: string; username: string; display_name: string; active: boolean }>(`select id, username, display_name, active from erp.app_user where ${identityClause} limit 1`, [subject]);
      const row = result.rows[0];
      return row ? { id: row.id, username: row.username, displayName: row.display_name, active: row.active } : null;
    } },
    companyResolver: { resolveSingle: async (user): Promise<CompanyContext | null> => {
      const result = await db.query<{ id: string; name: string; jurisdiction_code: string; base_currency_code: string; timezone: string; financial_year_profile: string; tax_registration_id: string | null }>('select c.id, c.name, c.jurisdiction_code, c.base_currency_code, c.timezone, c.financial_year_profile, ctr.gstin as tax_registration_id from erp.company c join erp.app_user u on u.company_id = c.id left join erp.company_tax_registration ctr on ctr.company_id = c.id where u.id = $1 and c.active = true', [user.id]);
      const row = result.rows[0];
      return row?.tax_registration_id ? { id: row.id, name: row.name, jurisdictionCode: row.jurisdiction_code, baseCurrencyCode: row.base_currency_code, timezone: row.timezone, financialYearProfile: row.financial_year_profile, taxRegistrationId: row.tax_registration_id } : null;
    } },
    rightsVersionProvider: { current: () => 'local' },
    ...(process.env.NODE_ENV === 'production' ? { rightsResolver: { resolve: (principal) => resolveRights(db, principal.company.id, principal.user.id) } } : {}),
  };
}

export async function resolveRights(db: Db, companyId: string, userId: string): Promise<ReadonlySet<string>> {
  const result = await db.query<{ resource: string; action: string }>(`
    select p.resource, p.action
    from erp.permission p
    where (
      exists (
        select 1 from erp.user_role ur
        join erp.role r on r.id = ur.role_id and r.company_id = $1 and r.active
        join erp.role_permission rp on rp.role_id = r.id and rp.permission_id = p.id
        where ur.user_id = $2
      )
      or exists (
        select 1 from erp.user_permission up
        where up.user_id = $2 and up.permission_id = p.id and up.allowed
      )
    )
    and not exists (
      select 1 from erp.user_permission up
      where up.user_id = $2 and up.permission_id = p.id and not up.allowed
    )
  `, [companyId, userId]);
  return new Set(result.rows.map((row) => `${row.resource}:${row.action}`));
}

async function verifyToken(token: string): Promise<{ subject: string }> {
  if (process.env.NODE_ENV !== 'production') {
    const expected = process.env.DEV_AUTH_TOKEN ?? 'aserp-local-admin';
    if (token !== expected) throw new AuthError('TOKEN_INVALID');
    return { subject: 'admin' };
  }
  const secret = process.env.SUPABASE_JWT_SECRET;
  if (!secret) throw new AuthError('TOKEN_INVALID');
  const parts = token.split('.');
  if (parts.length !== 3) throw new AuthError('TOKEN_INVALID');
  const [encodedHeader, encodedPayload, signature] = parts;
  let header: { alg?: string };
  let payload: { sub?: string; exp?: number };
  try {
    header = JSON.parse(Buffer.from(encodedHeader!, 'base64url').toString('utf8')) as { alg?: string };
    payload = JSON.parse(Buffer.from(encodedPayload!, 'base64url').toString('utf8')) as { sub?: string; exp?: number };
  } catch {
    throw new AuthError('TOKEN_INVALID');
  }
  if (payload.exp !== undefined && payload.exp <= Math.floor(Date.now() / 1000)) throw new AuthError('TOKEN_EXPIRED');
  if (header.alg !== 'HS256' || !payload.sub) throw new AuthError('TOKEN_INVALID');
  const expected = createHmac('sha256', secret).update(`${encodedHeader}.${encodedPayload}`).digest();
  const actual = Buffer.from(signature!, 'base64url');
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) throw new AuthError('TOKEN_INVALID');
  return { subject: payload.sub };
}

export function createLocalPolicies(): RightPolicyResolver {
  return { allows: (principal, resource, action) => process.env.NODE_ENV !== 'production' && Boolean(principal.user.active && resource && action), allowedFields: () => new Set(['*']) };
}

export function createDatabasePolicies(): RightPolicyResolver {
  return { allows: (principal, resource, action) => Boolean(principal.user.active && principal.rights?.has(`${resource}:${action}`)), allowedFields: () => new Set(['*']) };
}

export function createSettingsRepository(db: Db): SettingsRepository {
  return {
    async definitions(companyId, key) {
      const result = await db.query<{ key: string; value_type: 'boolean' | 'integer' | 'decimal' | 'text' | 'date' | 'json'; label: string; help_text: string; validation: Record<string, unknown> }>('select key, value_type, label, help_text, validation from erp.setting_definition where ($1::text is null or key = $1) order by key', [key ?? null]);
      return result.rows.map((row) => ({ key: row.key, valueType: row.value_type, label: row.label, helpText: row.help_text, validate: (value: unknown) => validateSetting(row.value_type, row.validation, value) }));
    },
    async values(companyId, key, principal): Promise<ScopedSettingValue[]> {
      const result = await db.query<{ scope_type: 'company' | 'role' | 'user'; value: unknown }>('select scope_type, value from erp.setting_value where company_id = $1 and setting_key = $2 and (scope_type = \'company\' or (scope_type = \'user\' and scope_id = $3)) order by case scope_type when \'user\' then 1 when \'role\' then 2 else 3 end, effective_from desc', [companyId, key, principal.user.id]);
      return result.rows.map((row) => ({ scope: row.scope_type, value: row.value }));
    },
    async save(companyId, key, value, principal) { await db.query('insert into erp.setting_value (company_id, setting_key, scope_type, value, created_by) values ($1, $2, \'user\', $3, $4)', [companyId, key, JSON.stringify(value), principal.user.id]); },
  };
}

function validateSetting(type: string, validation: Record<string, unknown>, value: unknown): boolean {
  if (type === 'boolean') return typeof value === 'boolean';
  if (type === 'integer' || type === 'decimal') return typeof value === 'number' && Number.isFinite(value);
  if (type === 'text' || type === 'date') return typeof value === 'string';
  if (type === 'json') return typeof value === 'object' && value !== null;
  const values = validation.enum;
  return !Array.isArray(values) || values.includes(value);
}

export interface LocalMaster extends MasterRecord { [key: string]: unknown; }

export function createMasterRepository(db: Db, table: 'item' | 'party' | 'unit' | 'category' | 'godown' | 'transporter' | 'hsn'): MasterRepository<LocalMaster> {
  const tableName = table === 'category' ? 'item_category' : table === 'hsn' ? 'hsn_code' : table;
  return {
    async list(companyId, query) { const result = await db.query<LocalMaster>(tableName === 'hsn_code' ? `select id, code, description as name, active from erp.hsn_code where company_id = $1 and ($2::text is null or code ilike '%' || $2 || '%' or description ilike '%' || $2 || '%') order by code` : `select * from erp.${tableName} where company_id = $1 and ($2::text is null or code ilike '%' || $2 || '%' or name ilike '%' || $2 || '%') order by name`, [companyId, query ?? null]); return result.rows; },
    async create(companyId, value) {
      if (table === 'item') {
        const unit = await db.query<{ id: string }>('select id from erp.unit where company_id = $1 and code = $2', [companyId, String(value.stockUnitCode ?? 'PCS')]);
        if (!unit.rows[0]) throw new Error('Stock unit not found');
        const result = await db.query<LocalMaster>('insert into erp.item (company_id, code, name, stock_unit_id, sale_rate, active) values ($1, $2, $3, $4, $5, $6) returning *', [companyId, value.code, value.name, unit.rows[0].id, Number(value.saleRate ?? 0), value.active]);
        return result.rows[0]!;
      }
      if (tableName === 'hsn_code') { const result = await db.query<LocalMaster>('insert into erp.hsn_code (company_id, code, description, active) values ($1, $2, $3, $4) returning id, code, description as name, active', [companyId, value.code, value.name, value.active]); return result.rows[0]!; }
      if (tableName !== 'party') { const result = await db.query<LocalMaster>(`insert into erp.${tableName} (company_id, code, name, active) values ($1, $2, $3, $4) returning *`, [companyId, value.code, value.name, value.active]); return result.rows[0]!; }
      const result = await db.query<LocalMaster>('insert into erp.party (company_id, code, name, is_customer, is_supplier, gstin, active) values ($1, $2, $3, $4, $5, $6, $7) returning *', [companyId, value.code, value.name, value.isCustomer !== false, value.isSupplier === true, value.gstin ?? null, value.active]);
      return result.rows[0]!;
    },
    async update(companyId, id, value) { const result = await db.query<LocalMaster>(tableName === 'hsn_code' ? 'update erp.hsn_code set code = coalesce($3, code), description = coalesce($4, description), active = coalesce($5, active) where company_id = $1 and id = $2 returning id, code, description as name, active' : `update erp.${tableName} set code = coalesce($3, code), name = coalesce($4, name), active = coalesce($5, active) where company_id = $1 and id = $2 returning *`, [companyId, id, value.code ?? null, value.name ?? null, value.active ?? null]); if (!result.rows[0]) throw new Error('Master not found'); return result.rows[0]; },
    async isUsed() { return false; },
    async commitImport(companyId, rows) { const output: LocalMaster[] = []; for (const row of rows) { const result = await db.query<LocalMaster>(`insert into erp.${tableName} (company_id, code, name, active) values ($1, $2, $3, $4) returning *`, [companyId, row.value.code, row.value.name, row.value.active]); output.push(result.rows[0]!); } return output; },
  };
}

export function createDocumentRepository(db: Db): DocumentRepository {
  return {
    async saveDraft(companyId, command, principal) {
      const type = await db.query<{ id: string }>('select id from erp.document_type where company_id = $1 and code = $2 and active = true', [companyId, command.documentTypeId]);
      const fy = await db.query<{ id: string }>('select id from erp.financial_year where company_id = $1 and starts_on <= $2 and ends_on >= $2 order by starts_on desc limit 1', [companyId, command.documentDate]);
      if (!type.rows[0] || !fy.rows[0]) throw new Error('Document type or financial year is not configured');
      const header = await db.query<{ id: string; version: number }>('insert into erp.document_header (company_id, document_type_id, financial_year_id, document_date, party_id, created_by) values ($1, $2, $3, $4, $5, $6) returning id, version', [companyId, type.rows[0].id, fy.rows[0].id, command.documentDate, command.partyId ?? null, principal.user.id]);
      for (const [index, line] of command.lines.entries()) await db.query('insert into erp.document_line (document_id, line_number, item_id, item_snapshot, unit_code, quantity, rate, discount_percent) values ($1, $2, $3, $4, $5, $6, $7, $8)', [header.rows[0]!.id, index + 1, line.itemId, JSON.stringify({ itemId: line.itemId }), line.unitCode, line.quantity, line.rate, line.discountPercent ?? 0]);
      return { id: header.rows[0]!.id, status: 'draft', version: header.rows[0]!.version } satisfies DocumentSummary;
    },
    async currentVersion(companyId, id) { const result = await db.query<{ version: number }>('select version from erp.document_header where company_id = $1 and id = $2', [companyId, id]); if (!result.rows[0]) throw new Error('Document not found'); return result.rows[0].version; },
    async post(companyId, id, expectedVersion) { const result = await db.query<{ id: string; version: number; document_number: string | null }>('update erp.document_header set status = \'posted\', version = version + 1, posted_at = now() where company_id = $1 and id = $2 and version = $3 and status = \'draft\' returning id, version, document_number', [companyId, id, expectedVersion]); if (!result.rows[0]) throw new Error('Document post conflict'); const summary: DocumentSummary = { id: result.rows[0].id, status: 'posted', version: result.rows[0].version }; if (result.rows[0].document_number) summary.number = result.rows[0].document_number; return summary; },
    async cancel(companyId, id, reason, expectedVersion) { const result = await db.query<{ id: string; version: number }>('update erp.document_header set status = \'cancelled\', version = version + 1, cancel_reason = $4, cancelled_at = now() where company_id = $1 and id = $2 and version = $3 and status <> \'cancelled\' returning id, version', [companyId, id, expectedVersion, reason]); if (!result.rows[0]) throw new Error('Document cancellation conflict'); return { id: result.rows[0].id, status: 'cancelled', version: result.rows[0].version }; },
    async downstreamUsage(companyId, id) { const result = await db.query<{ source_id: string; line_id: string; item_id: string; quantity: string }>('select coalesce(sm.source_document_id, dl.document_id) as source_id, coalesce(sm.source_line_id, dl.id) as line_id, coalesce(sm.item_id, dl.item_id) as item_id, coalesce(sm.quantity, dl.quantity) as quantity from erp.document_line dl left join erp.stock_movement sm on sm.source_document_id = dl.document_id and sm.source_line_id = dl.id where dl.document_id = $1 and (sm.id is not null or dl.source_line_id is not null)', [id]); return result.rows.map((row) => ({ sourceId: row.source_id, lineId: row.line_id, itemId: row.item_id, quantity: Number(row.quantity) })); },
    async reverseAndRepost(companyId, id, command, reason, principal) {
      const client = await db.connect();
      try {
        await client.query('begin');
        const original = await client.query<{ document_type_id: string; financial_year_id: string; party_id: string | null; version: number; status: string }>('select document_type_id, financial_year_id, party_id, version, status from erp.document_header where company_id = $1 and id = $2 for update', [companyId, id]);
        const row = original.rows[0];
        if (!row || row.status !== 'posted') throw new Error('Only a posted document can be edited');
        const cancelled = await client.query<{ version: number }>('update erp.document_header set status = \'cancelled\', version = version + 1, cancel_reason = $3, cancelled_at = now(), updated_at = now() where company_id = $1 and id = $2 and status = \'posted\' returning version', [companyId, id, `Replaced: ${reason}`]);
        if (!cancelled.rows[0]) throw new Error('Posted document changed before edit completed');
        const replacement = await client.query<{ id: string; version: number }>('insert into erp.document_header (company_id, document_type_id, financial_year_id, document_date, status, version, party_id, parent_document_id, created_by, posted_at) select company_id, document_type_id, financial_year_id, $3, \'posted\', 1, party_id, id, $4, now() from erp.document_header where id = $1 and company_id = $2 returning id, version', [id, companyId, command.documentDate, principal.user.id]);
        const replacementRow = replacement.rows[0];
        if (!replacementRow) throw new Error('Replacement document could not be created');
        for (const [index, line] of command.lines.entries()) await client.query('insert into erp.document_line (document_id, line_number, item_id, item_snapshot, unit_code, quantity, rate, discount_percent, source_line_id) values ($1, $2, $3, $4, $5, $6, $7, $8, null)', [replacementRow.id, index + 1, line.itemId, JSON.stringify({ itemId: line.itemId, replacedDocumentId: id }), line.unitCode, line.quantity, line.rate, line.discountPercent ?? 0]);
        await client.query('commit');
        return { id: replacementRow.id, status: 'posted', version: replacementRow.version } satisfies DocumentSummary;
      } catch (error) { await client.query('rollback'); throw error; } finally { client.release(); }
    },
  };
}

export function createStockRepository(db: Db): StockRepository {
  return {
    async balance(companyId, itemId, godownId) { const result = await db.query<{ quantity: string; average_cost: string }>('select coalesce(sum(case when direction in (\'in\', \'transfer_in\', \'adjustment_in\') then quantity else -quantity end), 0) as quantity, coalesce((array_agg(average_cost order by effective_at desc, sequence desc))[1], 0) as average_cost from erp.stock_movement where company_id = $1 and item_id = $2 and godown_id = $3', [companyId, itemId, godownId]); return { quantity: Number(result.rows[0]?.quantity ?? 0), averageCost: Number(result.rows[0]?.average_cost ?? 0) }; },
    async append(companyId, itemId, godownId, movement, averageCost) { await db.query('insert into erp.stock_movement (company_id, item_id, godown_id, effective_at, sequence, direction, quantity, rate, average_cost) values ($1, $2, $3, now(), extract(epoch from clock_timestamp())::bigint, $4, $5, $6, $7)', [companyId, itemId, godownId, movement.direction, movement.quantity, movement.rate ?? 0, averageCost]); },
  };
}

export function createJournalRepository(db: Db): JournalRepository {
  return { async post(companyId, lines, principal) { const entry = await db.query<{ id: string }>('insert into erp.journal_entry (company_id, financial_year_id, entry_date, created_by) values ($1, (select id from erp.financial_year where company_id = $1 order by starts_on desc limit 1), current_date, $2) returning id', [companyId, principal.user.id]); for (const line of lines) await db.query('insert into erp.journal_line (journal_entry_id, ledger_id, debit_minor, credit_minor) values ($1, $2, $3, $4)', [entry.rows[0]!.id, line.accountId, line.debitMinor.toString(), line.creditMinor.toString()]); return { id: entry.rows[0]!.id }; } };
}

export function createReportRepository(db: Db): ReportRepository {
  return { async run(companyId, report) {
    if (report === 'stock/summary') { const result = await db.query('select item_id as "itemId", godown_id as "godownId", sum(case when direction in (\'in\', \'transfer_in\', \'adjustment_in\') then quantity else -quantity end) as quantity, max(average_cost) as "averageCost", (array_agg(coalesce(source_document_id, id)))[1] as "sourceId" from erp.stock_movement where company_id = $1 group by item_id, godown_id', [companyId]); return result.rows as never; }
    if (report === 'stock/ledger') { const result = await db.query('select id as "sourceId", item_id as "itemId", godown_id as "godownId", effective_at as "effectiveAt", direction, quantity, rate, average_cost as "averageCost", source_document_id as "sourceDocumentId" from erp.stock_movement where company_id = $1 order by effective_at desc, sequence desc limit 1000', [companyId]); return result.rows as never; }
    if (report === 'sales' || report === 'purchases') { const direction = report === 'sales' ? 'outward' : 'inward'; const result = await db.query('select h.id as "sourceId", h.document_date as "documentDate", h.status, h.document_number as number, h.party_id as "partyId", dt.code as "documentType" from erp.document_header h join erp.document_type dt on dt.id = h.document_type_id where h.company_id = $1 and dt.direction = $2 order by h.document_date desc limit 500', [companyId, direction]); return result.rows as never; }
    if (report === 'accounts/trial-balance') { const result = await db.query('select ledger_id as "sourceId", sum(debit_minor) as debit, sum(credit_minor) as credit from erp.journal_line jl join erp.journal_entry je on je.id = jl.journal_entry_id where je.company_id = $1 group by ledger_id', [companyId]); return result.rows as never; }
    if (report === 'gst/summary') { const result = await db.query('select document_date as "documentDate", status, coalesce(tax_snapshot, \'{}\'::jsonb) as "taxSnapshot", count(*)::integer as "documentCount" from erp.document_header where company_id = $1 group by document_date, status, tax_snapshot order by document_date desc limit 500', [companyId]); return result.rows as never; }
    throw new Error('Unknown report');
  } };
}

export function createUserRepository(db: Db): UserAdminRepository {
  return {
    async list(companyId) { const result = await db.query('select id, username, display_name as "displayName", active from erp.app_user where company_id = $1 order by username', [companyId]); return result.rows; },
    async create(companyId, input) { const result = await db.query('insert into erp.app_user (company_id, username, display_name) values ($1, $2, $3) returning id, username, display_name as "displayName", active', [companyId, input.username.trim(), input.displayName.trim()]); const user = result.rows[0]; if (!user) throw new Error('User could not be created'); if (input.roleName) await db.query('insert into erp.user_role (user_id, role_id) select $1, id from erp.role where company_id = $2 and name = $3 on conflict do nothing', [user.id, companyId, input.roleName]); return user; },
    async update(companyId, id, input) { const result = await db.query('update erp.app_user set display_name = coalesce($3, display_name), active = coalesce($4, active) where company_id = $1 and id = $2 returning id, username, display_name as "displayName", active', [companyId, id, input.displayName ?? null, input.active ?? null]); if (!result.rows[0]) throw new Error('User not found'); return result.rows[0]; },
  };
}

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
