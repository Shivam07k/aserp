import { describe, expect, it, vi } from 'vitest';
import { createAccountingService, type JournalRepository } from './service.js';
import type { RequestPrincipal, RightPolicyResolver } from '../../auth/types.js';

const principal = { requestId: 'r', token: { subject: 's' }, user: { id: 'u', username: 'admin', displayName: 'Admin', active: true }, company: { id: 'c', name: 'Demo', jurisdictionCode: 'IN', baseCurrencyCode: 'INR', timezone: 'Asia/Kolkata', financialYearProfile: 'APR_MAR', taxRegistrationId: 't' } } as RequestPrincipal;
const policies: RightPolicyResolver = { allows: () => true, allowedFields: () => new Set() };
const repository: JournalRepository = { post: vi.fn(async () => ({ id: 'j' })) };

describe('accounting service', () => {
  it('does not persist an unbalanced journal', async () => {
    await expect(createAccountingService(repository, policies).post(principal, [{ accountId: 'a', debitMinor: 1n, creditMinor: 0n }, { accountId: 'b', debitMinor: 0n, creditMinor: 0n }])).rejects.toThrow('not balanced');
    expect(repository.post).not.toHaveBeenCalled();
  });
});
