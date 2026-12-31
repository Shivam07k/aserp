import { describe, expect, it, vi } from 'vitest';
import { createDocumentService, type DocumentRepository } from './service.js';
import type { RequestPrincipal, RightPolicyResolver } from '../../auth/types.js';

const principal = { requestId: 'r', token: { subject: 's' }, user: { id: 'u', username: 'admin', displayName: 'Admin', active: true }, company: { id: 'c', name: 'Demo', jurisdictionCode: 'IN', baseCurrencyCode: 'INR', timezone: 'Asia/Kolkata', financialYearProfile: 'APR_MAR', taxRegistrationId: 't' } } as RequestPrincipal;
const policies: RightPolicyResolver = { allows: () => true, allowedFields: () => new Set() };
const repository: DocumentRepository = { saveDraft: vi.fn(async () => ({ id: 'd', status: 'draft' as const, version: 0 })), currentVersion: vi.fn(async () => 3), post: vi.fn(async () => ({ id: 'd', status: 'posted' as const, version: 4 })), cancel: vi.fn(async () => ({ id: 'd', status: 'cancelled' as const, version: 4 })) };
const command = { documentTypeId: 'invoice', documentDate: '2026-12-31', lines: [{ itemId: 'i', quantity: 1, unitCode: 'PCS', rate: 100 }] };

describe('document service', () => {
  it('saves validated drafts', async () => { await expect(createDocumentService(repository, policies).saveDraft(principal, command)).resolves.toMatchObject({ status: 'draft' }); });
  it('requires a cancellation reason', async () => { await expect(createDocumentService(repository, policies).cancel(principal, 'd', '', 3)).rejects.toThrow('reason'); });
  it('rejects stale posts before repository posting', async () => { await expect(createDocumentService(repository, policies).post(principal, 'd', 2)).rejects.toThrow('version conflict'); expect(repository.post).not.toHaveBeenCalled(); });
});
