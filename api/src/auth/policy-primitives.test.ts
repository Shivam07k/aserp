import { describe, expect, it } from 'vitest';
import { AuthError } from './auth-errors.js';
import { filterFields } from './field-filter.js';
import { requireRight } from './require-right.js';
import type { RequestPrincipal, RightPolicyResolver } from './types.js';

const principal = {
  requestId: 'req-1',
  token: { subject: 'subject-1' },
  user: { id: 'user-1', username: 'asha', displayName: 'Asha', active: true },
  company: { id: 'company-1', name: 'Asha Textiles', jurisdictionCode: 'IN', baseCurrencyCode: 'INR', timezone: 'Asia/Kolkata', financialYearProfile: 'APR-MAR', taxRegistrationId: 'GST-1' }
} satisfies RequestPrincipal;

function policies(allowed: boolean, fields: ReadonlySet<string>): RightPolicyResolver {
  return { allows: () => allowed, allowedFields: () => fields };
}

describe('server policy primitives', () => {
  it('allows configured actions and rejects forbidden actions with a stable code', () => {
    requireRight(principal, 'items', 'View', policies(true, new Set()));
    expect(() => requireRight(principal, 'items', 'Edit', policies(false, new Set()))).toThrowError(AuthError);
    try {
      requireRight(principal, 'items', 'Edit', policies(false, new Set()));
    } catch (error) {
      expect(error).toMatchObject({ code: 'RIGHT_FORBIDDEN', status: 403 });
    }
  });

  it('removes fields at the API boundary instead of relying on UI hiding', () => {
    const result = filterFields(principal, 'items', [{ id: 'item-1', name: 'Cotton', cost: 100 }], policies(true, new Set(['id', 'name'])));
    expect(result).toEqual([{ id: 'item-1', name: 'Cotton' }]);
    expect(result[0]).not.toHaveProperty('cost');
  });
});
