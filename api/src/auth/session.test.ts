import { createServer } from 'node:http';
import { afterEach, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { AuthError } from './auth-errors.js';
import type { AuthDependencies, ActiveUser, CompanyContext } from './types.js';

const servers: ReturnType<typeof createServer>[] = [];
const user: ActiveUser = { id: 'user-1', username: 'asha', displayName: 'Asha', active: true };
const company: CompanyContext = {
  id: 'company-1', name: 'Asha Textiles', jurisdictionCode: 'IN', baseCurrencyCode: 'INR',
  timezone: 'Asia/Kolkata', financialYearProfile: 'APR-MAR', taxRegistrationId: 'GST-1'
};

function dependencies(overrides: Partial<AuthDependencies> = {}): AuthDependencies {
  return {
    tokenVerifier: { verify: async (token) => {
      if (token === 'expired') throw new AuthError('TOKEN_EXPIRED');
      if (token !== 'good') throw new AuthError('TOKEN_INVALID');
      return { subject: 'subject-1' };
    } },
    userResolver: { resolveFresh: async () => user },
    companyResolver: { resolveSingle: async () => company },
    rightsVersionProvider: { current: () => '0' },
    ...overrides
  };
}

async function request(path: string, init: globalThis.RequestInit = {}, deps = dependencies()) {
  const server = createServer(createApp(deps));
  servers.push(server);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('ephemeral server did not bind');
  return fetch(`http://127.0.0.1:${address.port}${path}`, init);
}

afterEach(() => {
  for (const server of servers.splice(0)) server.close();
});

describe('session boundary', () => {
  it('returns the exact redacted session envelope', async () => {
    const response = await request('/api/v1/session', { headers: { Authorization: 'Bearer good' } });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      user: { id: 'user-1', username: 'asha', displayName: 'Asha' },
      company,
      rightsVersion: '0'
    });
    expect(response.headers.get('x-request-id')).toBeTruthy();
  });

  it.each([
    [undefined, 'AUTH_REQUIRED', 401],
    ['Basic good', 'TOKEN_MALFORMED', 401],
    ['Bearer', 'TOKEN_MALFORMED', 401],
    ['Bearer one two', 'TOKEN_MALFORMED', 401],
    ['Bearer bad, Bearer good', 'TOKEN_MALFORMED', 401],
    ['Bearer bad', 'TOKEN_INVALID', 401],
    ['Bearer expired', 'TOKEN_EXPIRED', 401]
  ])('rejects credential %s with %s', async (authorization, code, status) => {
    const headers = authorization === undefined ? {} : { Authorization: authorization };
    const response = await request('/api/v1/session', { headers });
    expect(response.status).toBe(status);
    expect(await response.json()).toMatchObject({ error: { code, message: expect.any(String), requestId: expect.any(String) } });
  });

  it('rejects an unknown or disabled user on every request', async () => {
    const unknown = await request('/api/v1/session', {}, dependencies({ userResolver: { resolveFresh: async () => null } }));
    expect(unknown.status).toBe(401);
    const disabled = await request('/api/v1/session', {}, dependencies({ userResolver: { resolveFresh: async () => ({ ...user, active: false }) } }));
    expect(disabled.status).toBe(403);
    expect((await disabled.json()).error.code).toBe('USER_DISABLED');
  });

  it('rejects missing or invalid company context', async () => {
    const response = await request('/api/v1/session', {}, dependencies({ companyResolver: { resolveSingle: async () => null } }));
    expect(response.status).toBe(403);
    expect((await response.json()).error.code).toBe('COMPANY_SCOPE_INVALID');
  });

  it('does not trust forged identity fields in request JSON', async () => {
    const response = await request('/api/v1/session', {
      method: 'POST',
      headers: { Authorization: 'Bearer good', 'content-type': 'application/json' },
      body: JSON.stringify({ userId: 'attacker', companyId: 'other-company', rightsVersion: '999' })
    });
    expect(response.status).toBe(404);
  });

  it('keeps health unauthenticated and unchanged', async () => {
    const response = await request('/health');
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: 'ok' });
  });
});
