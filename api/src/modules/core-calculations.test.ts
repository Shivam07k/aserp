import { describe, expect, it } from 'vitest';
import { assertBalancedJournal } from './accounts/journal.js';
import { calculateGst } from './gst/calculation.js';
import { applyStockMovement } from './stock/valuation.js';

describe('cross-module accounting calculations', () => {
  it('moves weighted-average stock cost on inward movement', () => {
    expect(applyStockMovement({ quantity: 10, averageCost: 100 }, {
      direction: 'in', quantity: 10, rate: 120,
    }, 'Block')).toEqual({ balance: { quantity: 20, averageCost: 110 } });
  });

  it('blocks negative stock under Block policy', () => {
    expect(() => applyStockMovement({ quantity: 2, averageCost: 100 }, {
      direction: 'out', quantity: 3,
    }, 'Block')).toThrow('Insufficient stock');
  });

  it('keeps a warn-policy negative movement explicit', () => {
    expect(applyStockMovement({ quantity: 2, averageCost: 100 }, {
      direction: 'out', quantity: 3,
    }, 'Warn')).toMatchObject({ balance: { quantity: -1 }, warning: 'Stock became negative' });
  });

  it('splits intra-state GST and uses IGST inter-state', () => {
    expect(calculateGst(10000n, 1800n, '27', '27')).toEqual({
      taxableMinor: 10000n, totalTaxMinor: 1800n, igstMinor: 0n, cgstMinor: 900n, sgstMinor: 900n,
    });
    expect(calculateGst(10000n, 1800n, '27', '29')).toMatchObject({ igstMinor: 1800n, cgstMinor: 0n, sgstMinor: 0n });
  });

  it('requires balanced journal debit and credit totals', () => {
    expect(() => assertBalancedJournal([
      { accountId: 'cash', debitMinor: 100n, creditMinor: 0n },
      { accountId: 'sales', debitMinor: 0n, creditMinor: 100n },
    ])).not.toThrow();
    expect(() => assertBalancedJournal([
      { accountId: 'cash', debitMinor: 100n, creditMinor: 0n },
      { accountId: 'sales', debitMinor: 0n, creditMinor: 99n },
    ])).toThrow('not balanced');
  });
});
