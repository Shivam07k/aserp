import { describe, expect, it } from 'vitest';
import {
  assertDocumentNumber,
  assertExpectedVersion,
  validateSaveDraft,
} from './schemas.js';

describe('document core schemas', () => {
  it('accepts the configured number alphabet and length', () => {
    expect(assertDocumentNumber('INV-2026/001')).toBe('INV-2026/001');
  });

  it('rejects numbers outside the 16-character contract', () => {
    expect(() => assertDocumentNumber('INV-2026-000000001')).toThrow('1-16');
    expect(() => assertDocumentNumber('INV 001')).toThrow('1-16');
  });

  it('rejects stale optimistic versions', () => {
    expect(() => assertExpectedVersion(4, 5)).toThrow('version conflict');
    expect(() => assertExpectedVersion(5, 5)).not.toThrow();
  });

  it('validates draft line quantities and discounts', () => {
    expect(() => validateSaveDraft({
      documentTypeId: 'sales-invoice',
      documentDate: '2026-12-31',
      lines: [{ itemId: 'item-1', quantity: 1, unitCode: 'PCS', rate: 100, discountPercent: 10 }],
    })).not.toThrow();

    expect(() => validateSaveDraft({
      documentTypeId: 'sales-invoice',
      documentDate: '2026-12-31',
      lines: [{ itemId: 'item-1', quantity: 1, unitCode: 'PCS', rate: 100, discountPercent: 101 }],
    })).toThrow('between 0 and 100');
  });
});
