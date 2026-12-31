import pg from 'pg';
import type { PoolClient } from 'pg';
import type { RequestPrincipal } from '../auth/types.js';

const { Pool } = pg;

export function createDatabasePool(connectionString = process.env.DATABASE_URL) {
  if (!connectionString) throw new Error('DATABASE_URL is required');
  return new Pool({ connectionString, max: 10, idleTimeoutMillis: 10_000 });
}

export async function withPrincipalTransaction<T>(
  pool: { connect(): Promise<PoolClient> },
  principal: RequestPrincipal,
  operation: (client: PoolClient) => Promise<T>,
): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('begin');
    await client.query(`
      select
        set_config('erp.user_id', $1, true),
        set_config('erp.company_id', $2, true),
        set_config('erp.request_id', $3, true)
    `, [principal.user.id, principal.company.id, principal.requestId]);
    const result = await operation(client);
    await client.query('commit');
    return result;
  } catch (error) {
    await client.query('rollback');
    throw error;
  } finally {
    client.release();
  }
}
