import { Router } from 'express';
import { getPrincipal } from '../../auth/auth-middleware.js';
import type { RightPolicyResolver } from '../../auth/types.js';

export interface PrintRepository { document(companyId: string, id: string): Promise<unknown>; }

export function printRouter(repository: PrintRepository, policies: RightPolicyResolver) {
  const router = Router();
  router.get('/documents/:id', async (request, response, next) => {
    try { const principal = getPrincipal(request); if (!policies.allows(principal, 'documents', 'Print')) throw new Error('Document printing is not allowed'); response.json(await repository.document(principal.company.id, request.params.id)); } catch (error) { next(error); }
  });
  return router;
}
