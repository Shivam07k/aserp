export interface ImportRow<T> {
  rowNumber: number;
  value: T;
}

export interface ImportRowError {
  rowNumber: number;
  code: string;
  message: string;
}

export interface ImportValidationResult<T> {
  validRows: Array<ImportRow<T>>;
  errors: ImportRowError[];
}

export function validateUniqueCodes<T>(
  rows: readonly ImportRow<T>[],
  getCode: (value: T) => string,
): ImportValidationResult<T> {
  const seen = new Map<string, number>();
  const validRows: Array<ImportRow<T>> = [];
  const errors: ImportRowError[] = [];

  for (const row of rows) {
    const code = getCode(row.value).trim().toUpperCase();
    if (!code) {
      errors.push({ rowNumber: row.rowNumber, code: 'CODE_REQUIRED', message: 'Code is required' });
      continue;
    }

    const previousRow = seen.get(code);
    if (previousRow !== undefined) {
      errors.push({
        rowNumber: row.rowNumber,
        code: 'DUPLICATE_CODE',
        message: `Code duplicates row ${previousRow}`,
      });
      continue;
    }

    seen.set(code, row.rowNumber);
    validRows.push(row);
  }

  return { validRows, errors };
}
