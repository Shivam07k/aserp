import { describe, expect, it, vi } from 'vitest';
import { withPrincipalTransaction } from './client.js';
import type { RequestPrincipal } from '../auth/types.js';

const principal = { requestId: 'req-1', token: { subject: 'sub-1' }, user: { id: 'user-1' }, company: { id: 'company-1' } } as RequestPrincipal;

describe('principal transaction boundary', () => {
  it('sets context, commits, and releases the connection', async () => {
    const client = { query: vi.fn(async () => ({ rows: [], rowCount: 0 })), release: vi.fn() };
    const pool = { connect: vi.fn(async () => client) };
    await expect(withPrincipalTransaction(pool, principal, async () => 'ok')).resolves.toBe('ok');
    expect(client.query).toHaveBeenNthCalledWith(1, 'begin');
    expect(client.query).toHaveBeenNthCalledWith(2, expect.stringContaining("set_config('erp.user_id'"), ['user-1', 'company-1', 'req-1']);
    expect(client.query).toHaveBeenNthCalledWith(3, 'commit');
    expect(client.release).toHaveBeenCalledOnce();
  });

  it('rolls back when the operation fails', async () => {
    const client = { query: vi.fn(async () => ({ rows: [], rowCount: 0 })), release: vi.fn() };
    const pool = { connect: vi.fn(async () => client) };
    await expect(withPrincipalTransaction(pool, principal, async () => { throw new Error('failed'); })).rejects.toThrow('failed');
    expect(client.query).toHaveBeenLastCalledWith('rollback');
    expect(client.release).toHaveBeenCalledOnce();
  });
});
