import { Router } from 'express';
import { getPrincipal } from '../../auth/auth-middleware.js';
import type { RightPolicyResolver } from '../../auth/types.js';

export interface LedgerRepository { list(companyId: string, query?: string): Promise<unknown[]>; create(companyId: string, input: { code: string; name: string; accountGroupId: string }): Promise<unknown>; }

export function ledgerRouter(repository: LedgerRepository, policies: RightPolicyResolver) {
  const router = Router();
  router.get('/', async (request, response, next) => { try { const principal = getPrincipal(request); if (!policies.allows(principal, 'accounts', 'View')) throw new Error('Ledger access is not allowed'); response.json({ rows: await repository.list(principal.company.id, typeof request.query.q === 'string' ? request.query.q : undefined) }); } catch (error) { next(error); } });
  router.post('/', async (request, response, next) => { try { const principal = getPrincipal(request); if (!policies.allows(principal, 'accounts', 'Add')) throw new Error('Ledger creation is not allowed'); if (!request.body?.code || !request.body?.name || !request.body?.accountGroupId) throw new Error('Ledger code, name, and account group are required'); response.status(201).json(await repository.create(principal.company.id, request.body)); } catch (error) { next(error); } });
  return router;
}
