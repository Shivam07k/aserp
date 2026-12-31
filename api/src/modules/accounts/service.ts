import { requireRight } from '../../auth/require-right.js';
import type { RequestPrincipal, RightPolicyResolver } from '../../auth/types.js';
import { assertBalancedJournal, type JournalLine } from './journal.js';

export interface JournalRepository { post(companyId: string, lines: readonly JournalLine[], principal: RequestPrincipal): Promise<{ id: string }>; }

export function createAccountingService(repository: JournalRepository, policies: RightPolicyResolver) {
  return {
    async post(principal: RequestPrincipal, lines: readonly JournalLine[]) {
      requireRight(principal, 'accounts', 'Add', policies);
      assertBalancedJournal(lines);
      return repository.post(principal.company.id, lines, principal);
    },
  };
}
