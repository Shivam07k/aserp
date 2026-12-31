import { describe, expect, it } from 'vitest';
import { validateUniqueCodes } from './import-validation.js';
import { convertSecondUnit, validateGstin } from './validation.js';

describe('master validation', () => {
  it('derives the GST state code and validates the check digit', () => {
    expect(validateGstin('27AAPFU0939F1ZV')).toEqual({ valid: true, stateCode: '27' });
  });

  it('rejects a changed GSTIN check digit', () => {
    expect(validateGstin('27AAPFU0939F1ZW')).toMatchObject({ valid: false });
  });

  it('converts a second unit using a positive factor', () => {
    expect(convertSecondUnit(12, 0.5)).toBe(6);
  });

  it('rejects invalid conversion factors', () => {
    expect(() => convertSecondUnit(2, 0)).toThrow('Conversion factor');
  });

  it('keeps valid import rows and reports duplicates without dropping the error', () => {
    expect(validateUniqueCodes([
      { rowNumber: 2, value: { code: 'item-1' } },
      { rowNumber: 3, value: { code: 'ITEM-1' } },
      { rowNumber: 4, value: { code: '' } },
    ], (value) => value.code)).toEqual({
      validRows: [{ rowNumber: 2, value: { code: 'item-1' } }],
      errors: [
        { rowNumber: 3, code: 'DUPLICATE_CODE', message: 'Code duplicates row 2' },
        { rowNumber: 4, code: 'CODE_REQUIRED', message: 'Code is required' },
      ],
    });
  });
});
