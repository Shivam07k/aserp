const GSTIN_CHARACTER_SET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';

export interface GstinValidation {
  valid: boolean;
  stateCode?: string;
  message?: string;
}

function gstinCharacterValue(character: string): number {
  return GSTIN_CHARACTER_SET.indexOf(character);
}

function gstinCheckDigit(body: string): string {
  let factor = 2;
  let sum = 0;

  for (let index = body.length - 1; index >= 0; index -= 1) {
    const product = gstinCharacterValue(body[index]!) * factor;
    sum += Math.floor(product / 36) + (product % 36);
    factor = product >= 36 ? 1 : factor + 1;
  }

  return GSTIN_CHARACTER_SET[(36 - (sum % 36)) % 36]!;
}

export function validateGstin(input: string): GstinValidation {
  const gstin = input.trim().toUpperCase();
  if (!/^[0-9A-Z]{15}$/.test(gstin)) {
    return { valid: false, message: 'GSTIN must contain exactly 15 letters and digits' };
  }

  const stateCode = gstin.slice(0, 2);
  if (!/^(?:0[1-9]|[12][0-9]|3[0-8]|97|99)$/.test(stateCode)) {
    return { valid: false, message: 'GSTIN has an unsupported state code' };
  }

  if (!/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(gstin.slice(2, 12))) {
    return { valid: false, message: 'GSTIN contains an invalid PAN segment' };
  }

  if (gstinCheckDigit(gstin.slice(0, 14)) !== gstin[14]) {
    return { valid: false, message: 'GSTIN check digit is invalid' };
  }

  return { valid: true, stateCode };
}

export function convertSecondUnit(quantity: number, conversionFactor: number): number {
  if (!Number.isFinite(quantity) || quantity < 0) {
    throw new Error('Quantity must be a finite non-negative number');
  }
  if (!Number.isFinite(conversionFactor) || conversionFactor <= 0) {
    throw new Error('Conversion factor must be a finite positive number');
  }
  return quantity * conversionFactor;
}
