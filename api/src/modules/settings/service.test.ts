import { describe, expect, it, vi } from 'vitest';
import { createSettingsService, type SettingsRepository } from './service.js';
import type { RequestPrincipal, RightPolicyResolver } from '../../auth/types.js';

const principal = { requestId: 'req-1', token: { subject: 'sub-1' }, user: { id: 'u-1', username: 'admin', displayName: 'Admin', active: true }, company: { id: 'c-1', name: 'Demo', jurisdictionCode: 'IN', baseCurrencyCode: 'INR', timezone: 'Asia/Kolkata', financialYearProfile: 'APR_MAR', taxRegistrationId: 'tax-1' } } as RequestPrincipal;
const policies: RightPolicyResolver = { allows: () => true, allowedFields: () => new Set() };

const repository: SettingsRepository = {
  definitions: vi.fn(async () => [{ key: 'stock.negative_policy', label: 'Negative stock', valueType: 'text' as const, helpText: 'Policy', validate: (value: unknown): value is string => value === 'Block' || value === 'Warn' || value === 'Allow' }]),
  values: vi.fn(async () => [{ scope: 'company' as const, value: 'Block' }]),
  save: vi.fn(async () => undefined),
};

describe('settings service', () => {
  it('returns resolved settings with metadata', async () => {
    await expect(createSettingsService(repository, policies).list(principal)).resolves.toEqual([{ key: 'stock.negative_policy', value: 'Block', source: 'company', label: 'Negative stock', valueType: 'text', helpText: 'Policy' }]);
  });

  it('validates before saving', async () => {
    await expect(createSettingsService(repository, policies).update(principal, 'stock.negative_policy', 'Invalid')).rejects.toThrow('Invalid value');
    expect(repository.save).not.toHaveBeenCalled();
  });
});
