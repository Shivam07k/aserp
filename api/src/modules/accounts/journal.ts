export interface JournalLine {
  accountId: string;
  debitMinor: bigint;
  creditMinor: bigint;
}

export function assertBalancedJournal(lines: readonly JournalLine[]): void {
  if (lines.length === 0) throw new Error('Journal must contain at least one line');
  let debit = 0n;
  let credit = 0n;

  for (const line of lines) {
    if (!line.accountId.trim()) throw new Error('Journal account is required');
    if (line.debitMinor < 0n || line.creditMinor < 0n) throw new Error('Journal values cannot be negative');
    if (line.debitMinor > 0n && line.creditMinor > 0n) throw new Error('Journal line cannot debit and credit together');
    if (line.debitMinor === 0n && line.creditMinor === 0n) throw new Error('Journal line cannot be zero');
    debit += line.debitMinor;
    credit += line.creditMinor;
  }

  if (debit !== credit) throw new Error('Journal is not balanced');
}
