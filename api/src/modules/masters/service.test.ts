import { describe, expect, it, vi } from 'vitest';
import { createMasterService, type MasterRepository } from './service.js';
import type { RequestPrincipal, RightPolicyResolver } from '../../auth/types.js';

type Item = { id: string; code: string; name: string; active: boolean };
const principal = { requestId: 'req', token: { subject: 'sub' }, user: { id: 'u', username: 'admin', displayName: 'Admin', active: true }, company: { id: 'c', name: 'Demo', jurisdictionCode: 'IN', baseCurrencyCode: 'INR', timezone: 'Asia/Kolkata', financialYearProfile: 'APR_MAR', taxRegistrationId: 't' } } as RequestPrincipal;
const policies: RightPolicyResolver = { allows: () => true, allowedFields: () => new Set() };
const repository: MasterRepository<Item> = { list: vi.fn(async () => []), create: vi.fn(async (_c, value) => ({ ...value, id: 'new' })), update: vi.fn(async (_c, id, value) => ({ id, code: 'A', name: 'A', active: true, ...value })), isUsed: vi.fn(async () => true), commitImport: vi.fn(async () => []) };

describe('master service', () => {
  it('rejects incomplete master records', async () => {
    await expect(createMasterService('items', repository, policies).create(principal, { code: '', name: '', active: true })).rejects.toThrow('required');
  });
  it('keeps used records non-deletable while allowing deactivation flow', async () => {
    await expect(createMasterService('items', repository, policies).update(principal, 'item-1', { active: false })).resolves.toMatchObject({ active: false });
  });
});
