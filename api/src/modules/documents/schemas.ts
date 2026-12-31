export type DocumentStatus = 'draft' | 'posted' | 'cancelled';

export interface SaveDraftCommand {
  documentId?: string;
  documentTypeId: string;
  documentDate: string;
  expectedVersion?: number;
  partyId?: string;
  lines: readonly DocumentLineInput[];
}

export interface DocumentLineInput {
  itemId: string;
  quantity: number;
  unitCode: string;
  rate: number;
  discountPercent?: number;
}

export interface DocumentSummary {
  id: string;
  status: DocumentStatus;
  version: number;
  number?: string;
}

export interface CommandResult<T> {
  data: T;
  requestId: string;
}

export function assertDocumentNumber(value: string): string {
  const number = value.trim();
  if (!number || number.length > 16 || !/^[A-Za-z0-9/-]+$/.test(number)) {
    throw new Error('Document number must be 1-16 letters, digits, hyphens, or slashes');
  }
  return number;
}

export function assertExpectedVersion(expectedVersion: number | undefined, currentVersion: number): void {
  if (expectedVersion === undefined) return;
  if (!Number.isInteger(expectedVersion) || expectedVersion < 0) {
    throw new Error('Expected version must be a non-negative integer');
  }
  if (expectedVersion !== currentVersion) {
    throw new Error('Document version conflict');
  }
}

export function validateSaveDraft(command: SaveDraftCommand): void {
  if (!command.documentTypeId.trim()) throw new Error('Document type is required');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(command.documentDate)) {
    throw new Error('Document date must use YYYY-MM-DD');
  }
  if (command.lines.length === 0) throw new Error('At least one document line is required');

  for (const line of command.lines) {
    if (!line.itemId.trim() || !line.unitCode.trim()) throw new Error('Item and unit are required');
    if (!Number.isFinite(line.quantity) || line.quantity <= 0) throw new Error('Quantity must be positive');
    if (!Number.isFinite(line.rate) || line.rate < 0) throw new Error('Rate must be non-negative');
    if (line.discountPercent !== undefined &&
      (!Number.isFinite(line.discountPercent) || line.discountPercent < 0 || line.discountPercent > 100)) {
      throw new Error('Discount percent must be between 0 and 100');
    }
  }
}
