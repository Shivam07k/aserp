import { afterEach, describe, expect, it } from 'vitest';
import { createServer } from 'node:http';
import { createHmac, generateKeyPairSync, sign as signData } from 'node:crypto';
import { createDatabasePolicies, createLocalAuthDependencies, resolveRights } from './dependencies.js';
import { resolvePrincipal } from '../auth/verify-token.js';
import type { RequestPrincipal } from '../auth/types.js';

const originalEnv = { ...process.env };
const servers: ReturnType<typeof createServer>[] = [];
afterEach(() => {
  process.env = { ...originalEnv };
  for (const server of servers.splice(0)) server.close();
});

const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
const jwk = { ...publicKey.export({ format: 'jwk' }), kid: 'test-kid', alg: 'ES256' };

function signEs256(payload: Record<string, unknown>) {
  const header = Buffer.from(JSON.stringify({ alg: 'ES256', kid: 'test-kid', typ: 'JWT' })).toString('base64url');
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signature = signData(null, Buffer.from(`${header}.${body}`), { key: privateKey, dsaEncoding: 'ieee-p1363' }).toString('base64url');
  return `${header}.${body}.${signature}`;
}

function signHs256(payload: Record<string, unknown>, secret: string) {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signature = createHmac('sha256', secret).update(`${header}.${body}`).digest('base64url');
  return `${header}.${body}.${signature}`;
}

async function startJwksServer() {
  const server = createServer((_request, response) => {
    response.setHeader('content-type', 'application/json');
    response.end(JSON.stringify({ keys: [jwk] }));
  });
  servers.push(server);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('ephemeral server did not bind');
  return `http://127.0.0.1:${address.port}`;
}

function testDependencies() {
  return createLocalAuthDependencies({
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
  } as never);
}

const principal: RequestPrincipal = {
  requestId: 'req-1',
  token: { subject: 'auth-user-id' },
  user: { id: 'user-1', username: 'admin', displayName: 'Admin', active: true },
  company: { id: 'company-1', name: 'Co', jurisdictionCode: 'IN', baseCurrencyCode: 'INR', timezone: 'Asia/Kolkata', financialYearProfile: 'APR_MAR', taxRegistrationId: 'GST' },
};

describe('production Supabase Auth boundary', () => {
  it('verifies ES256 JWTs via JWKS and rejects dev, expired, and forged tokens', async () => {
    process.env.NODE_ENV = 'production';
    process.env.SUPABASE_URL = await startJwksServer();
    delete process.env.SUPABASE_JWT_SECRET;
    const deps = testDependencies();

    const token = signEs256({ sub: 'auth-user-id', exp: Math.floor(Date.now() / 1000) + 3600 });
    const resolved = await resolvePrincipal(`Bearer ${token}`, 'req-1', deps);
    expect(resolved.user.id).toBe('user-1');
    expect(resolved.rights).toEqual(new Set(['documents:Approve']));
    expect(createDatabasePolicies().allows(resolved, 'documents', 'Approve')).toBe(true);
    expect(createDatabasePolicies().allows(resolved, 'documents', 'Cancel')).toBe(false);

    await expect(resolvePrincipal('Bearer aserp-local-admin', 'req-1', deps)).rejects.toMatchObject({ code: 'TOKEN_INVALID' });
    const expired = signEs256({ sub: 'auth-user-id', exp: Math.floor(Date.now() / 1000) - 10 });
    await expect(resolvePrincipal(`Bearer ${expired}`, 'req-1', deps)).rejects.toMatchObject({ code: 'TOKEN_EXPIRED' });
    const forged = signHs256({ sub: 'auth-user-id' }, 'attacker-secret');
    await expect(resolvePrincipal(`Bearer ${forged}`, 'req-1', deps)).rejects.toMatchObject({ code: 'TOKEN_INVALID' });
  });

  it('supports legacy HS256 tokens when SUPABASE_JWT_SECRET is configured', async () => {
    process.env.NODE_ENV = 'production';
    process.env.SUPABASE_URL = await startJwksServer();
    process.env.SUPABASE_JWT_SECRET = 'legacy-secret';
    const token = signHs256({ sub: 'auth-user-id', exp: Math.floor(Date.now() / 1000) + 3600 }, 'legacy-secret');
    const resolved = await resolvePrincipal(`Bearer ${token}`, 'req-1', testDependencies());
    expect(resolved.user.id).toBe('user-1');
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
