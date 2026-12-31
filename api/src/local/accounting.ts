import { randomUUID } from 'node:crypto';
import type { Pool, PoolClient } from 'pg';
import type { JournalRepository } from '../modules/accounts/service.js';

export function createAccountingRepository(pool: Pick<Pool, 'connect'>): JournalRepository {
  return {
    async post(companyId, lines, principal) {
      const client = await pool.connect();
      try {
        await client.query('begin');
        const period = await client.query<{ id: string }>('select ap.id from erp.accounting_period ap join erp.financial_year fy on fy.id = ap.financial_year_id where ap.company_id = $1 and current_date between ap.starts_on and ap.ends_on and ap.status = \'open\' limit 1', [companyId]);
        if (!period.rows[0]) throw new Error('Accounting period is closed or not configured');
        const entry = await client.query<{ id: string }>('insert into erp.journal_entry (company_id, financial_year_id, entry_date, status, source_key, created_by) values ($1, (select financial_year_id from erp.accounting_period where id = $2), current_date, \'draft\', $3, $4) returning id', [companyId, period.rows[0].id, `api:${principal.requestId}:${randomUUID()}`, principal.user.id]);
        for (const line of lines) await client.query('insert into erp.journal_line (journal_entry_id, ledger_id, debit_minor, credit_minor) values ($1, $2, $3, $4)', [entry.rows[0]!.id, line.accountId, line.debitMinor.toString(), line.creditMinor.toString()]);
        await client.query('select erp.assert_journal_balanced($1)', [entry.rows[0]!.id]);
        await client.query('update erp.journal_entry set status = \'posted\' where id = $1', [entry.rows[0]!.id]);
        await client.query('commit');
        return { id: entry.rows[0]!.id };
      } catch (error) { await client.query('rollback'); throw error; } finally { client.release(); }
    },
  };
}
