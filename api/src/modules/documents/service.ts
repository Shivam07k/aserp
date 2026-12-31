import { requireRight } from '../../auth/require-right.js';
import type { RequestPrincipal, RightPolicyResolver } from '../../auth/types.js';
import { assertExpectedVersion, validateSaveDraft, type DocumentSummary, type SaveDraftCommand } from './schemas.js';

export interface DocumentRepository {
  saveDraft(companyId: string, command: SaveDraftCommand, principal: RequestPrincipal): Promise<DocumentSummary>;
  currentVersion(companyId: string, id: string): Promise<number>;
  post(companyId: string, id: string, expectedVersion: number, principal: RequestPrincipal): Promise<DocumentSummary>;
  cancel(companyId: string, id: string, reason: string, expectedVersion: number, principal: RequestPrincipal): Promise<DocumentSummary>;
  downstreamUsage?(companyId: string, id: string): Promise<ReadonlyArray<{ sourceId: string; lineId: string; itemId: string; quantity: number }>>;
  reverseAndRepost?(companyId: string, id: string, command: SaveDraftCommand, reason: string, principal: RequestPrincipal): Promise<DocumentSummary>;
}

export function createDocumentService(repository: DocumentRepository, policies: RightPolicyResolver) {
  return {
    async saveDraft(principal: RequestPrincipal, command: SaveDraftCommand) {
      requireRight(principal, 'documents', command.documentId ? 'Edit' : 'Add', policies);
      validateSaveDraft(command);
      return repository.saveDraft(principal.company.id, command, principal);
    },
    async post(principal: RequestPrincipal, id: string, expectedVersion: number) {
      requireRight(principal, 'documents', 'Approve', policies);
      assertExpectedVersion(expectedVersion, await repository.currentVersion(principal.company.id, id));
      return repository.post(principal.company.id, id, expectedVersion, principal);
    },
    async cancel(principal: RequestPrincipal, id: string, reason: string, expectedVersion: number) {
      requireRight(principal, 'documents', 'Cancel', policies);
      if (!reason.trim()) throw new Error('Cancellation reason is required');
      assertExpectedVersion(expectedVersion, await repository.currentVersion(principal.company.id, id));
      return repository.cancel(principal.company.id, id, reason.trim(), expectedVersion, principal);
    },
    async editPosted(principal: RequestPrincipal, id: string, command: SaveDraftCommand, reason: string) {
      requireRight(principal, 'documents', 'Edit', policies);
      if (!reason.trim()) throw new Error('Posted-edit reason is required');
      if (!repository.downstreamUsage || !repository.reverseAndRepost) throw new Error('Posted-edit workflow is not configured');
      const blockers = await repository.downstreamUsage(principal.company.id, id);
      const requested = new Map(command.lines.map((line) => [line.itemId, line.quantity]));
      const blocking = blockers.filter((usage) => (requested.get(usage.itemId) ?? 0) < usage.quantity);
      if (blocking.length) throw new Error(`Posted edit blocked by ${blocking.length} downstream usage record(s)`);
      validateSaveDraft(command);
      return repository.reverseAndRepost(principal.company.id, id, command, reason.trim(), principal);
    },
  };
}
