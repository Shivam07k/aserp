export interface GstSplit {
  taxableMinor: bigint;
  totalTaxMinor: bigint;
  igstMinor: bigint;
  cgstMinor: bigint;
  sgstMinor: bigint;
}

export function calculateGst(
  taxableMinor: bigint,
  rateBasisPoints: bigint,
  supplierStateCode: string,
  placeOfSupplyStateCode: string,
): GstSplit {
  if (taxableMinor < 0n) throw new Error('Taxable amount cannot be negative');
  if (rateBasisPoints < 0n) throw new Error('GST rate cannot be negative');
  const totalTaxMinor = (taxableMinor * rateBasisPoints + 5000n) / 10000n;

  if (supplierStateCode !== placeOfSupplyStateCode) {
    return { taxableMinor, totalTaxMinor, igstMinor: totalTaxMinor, cgstMinor: 0n, sgstMinor: 0n };
  }

  const cgstMinor = totalTaxMinor / 2n;
  return {
    taxableMinor,
    totalTaxMinor,
    igstMinor: 0n,
    cgstMinor,
    sgstMinor: totalTaxMinor - cgstMinor,
  };
}
