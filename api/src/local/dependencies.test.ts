import { afterEach, describe, expect, it } from 'vitest';
import { createHmac } from 'node:crypto';
import { createDatabasePolicies, createLocalAuthDependencies, resolveRights } from './dependencies.js';
import { resolvePrincipal } from '../auth/verify-token.js';
import type { RequestPrincipal } from '../auth/types.js';

const originalEnv = { ...process.env };
afterEach(() => { process.env = { ...originalEnv }; });

function signJwt(payload: Record<string, unknown>, secret: string) {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signature = createHmac('sha256', secret).update(`${header}.${body}`).digest('base64url');
  return `${header}.${body}.${signature}`;
}

const principal: RequestPrincipal = {
  requestId: 'req-1',
  token: { subject: 'auth-user-id' },
  user: { id: 'user-1', username: 'admin', displayName: 'Admin', active: true },
  company: { id: 'company-1', name: 'Co', jurisdictionCode: 'IN', baseCurrencyCode: 'INR', timezone: 'Asia/Kolkata', financialYearProfile: 'APR_MAR', taxRegistrationId: 'GST' },
};

describe('production Supabase Auth boundary', () => {
  it('verifies HS256 JWTs by SUPABASE_JWT_SECRET and rejects the dev token', async () => {
    process.env.NODE_ENV = 'production';
    process.env.SUPABASE_JWT_SECRET = 'production-secret';
    const db = {
      query: async (sql: string, params?: unknown[]) => {
        if (sql.includes('from erp.app_user')) {
          expect(sql).toContain('identity_subject = $1');
          expect(params).toEqual(['auth-user-id']);
          return { rows: [{ id: 'user-1', username: 'admin', display_name: 'Admin', active: true }] };
        }
        if (sql.includes('erp.company')) return { rows: [{ id: 'company-1', name: 'Co', jurisdiction_code: 'IN', base_currency_code: 'INR', timezone: 'Asia/Kolkata', financial_year_profile: 'APR_MAR', tax_registration_id: 'GST' }] };
        return { rows: [{ resource: 'documents', action: 'Approve' }] };
      },
      connect: async () => { throw new Error('unused'); },
    };
    const deps = createLocalAuthDependencies(db as never);
    const token = signJwt({ sub: 'auth-user-id', exp: Math.floor(Date.now() / 1000) + 3600 }, 'production-secret');
    const resolved = await resolvePrincipal(`Bearer ${token}`, 'req-1', deps);
    expect(resolved.user.id).toBe('user-1');
    expect(resolved.rights).toEqual(new Set(['documents:Approve']));
    expect(createDatabasePolicies().allows(resolved, 'documents', 'Approve')).toBe(true);
    expect(createDatabasePolicies().allows(resolved, 'documents', 'Cancel')).toBe(false);

    await expect(resolvePrincipal('Bearer aserp-local-admin', 'req-1', deps)).rejects.toMatchObject({ code: 'TOKEN_INVALID' });
    const expired = signJwt({ sub: 'auth-user-id', exp: Math.floor(Date.now() / 1000) - 10 }, 'production-secret');
    await expect(resolvePrincipal(`Bearer ${expired}`, 'req-1', deps)).rejects.toMatchObject({ code: 'TOKEN_EXPIRED' });
    const wrongSecret = signJwt({ sub: 'auth-user-id' }, 'other-secret');
    await expect(resolvePrincipal(`Bearer ${wrongSecret}`, 'req-1', deps)).rejects.toMatchObject({ code: 'TOKEN_INVALID' });
  });

  it('maps database rights including explicit user denials', async () => {
    const db = { query: async () => ({ rows: [{ resource: 'settings', action: 'View' }, { resource: 'reports', action: 'Export' }] }) };
    const rights = await resolveRights(db as never, 'company-1', 'user-1');
    const policies = createDatabasePolicies();
    expect(policies.allows({ ...principal, rights }, 'settings', 'View')).toBe(true);
    expect(policies.allows({ ...principal, rights }, 'settings', 'Edit')).toBe(false);
    expect(policies.allows(principal, 'settings', 'View')).toBe(false);
  });
});
