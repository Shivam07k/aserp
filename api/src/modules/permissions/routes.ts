import { Router } from 'express';
import { getPrincipal } from '../../auth/auth-middleware.js';
import type { RightPolicyResolver } from '../../auth/types.js';

export interface PermissionRepository { list(companyId: string): Promise<unknown[]>; }

export function permissionsRouter(repository: PermissionRepository, policies: RightPolicyResolver) {
  const router = Router();
  router.get('/', async (request, response, next) => { try { const principal = getPrincipal(request); if (!policies.allows(principal, 'users', 'View')) throw new Error('Permission access is not allowed'); response.json({ rows: await repository.list(principal.company.id) }); } catch (error) { next(error); } });
  return router;
}
