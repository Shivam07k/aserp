import { describe, expect, it } from 'vitest';
import { resolveSetting } from './settings-resolution.js';

const discountDefinition = {
  key: 'sales.max_discount_percent',
  validate: (value: unknown): value is number =>
    typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 100,
};

describe('settings precedence', () => {
  it('resolves user over role over company', () => {
    const resolved = resolveSetting(discountDefinition, [
      { scope: 'company', value: 5 },
      { scope: 'role', value: 10 },
      { scope: 'user', value: 15 },
    ]);

    expect(resolved).toEqual({ key: discountDefinition.key, value: 15, source: 'user' });
  });

  it('falls back when a narrower scope is absent', () => {
    const resolved = resolveSetting(discountDefinition, [
      { scope: 'company', value: 5 },
      { scope: 'role', value: 10 },
    ]);

    expect(resolved).toEqual({ key: discountDefinition.key, value: 10, source: 'role' });
  });

  it('rejects an invalid value at the winning scope', () => {
    const resolveInvalid = () => resolveSetting(discountDefinition, [
      { scope: 'company', value: 5 },
      { scope: 'user', value: 101 },
    ]);

    expect(resolveInvalid).toThrow('Invalid value for setting sales.max_discount_percent');
  });

  it('returns undefined when no scope has a value', () => {
    expect(resolveSetting(discountDefinition, [])).toBeUndefined();
  });
});
