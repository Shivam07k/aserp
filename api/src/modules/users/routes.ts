import { Router } from 'express';
import { getPrincipal } from '../../auth/auth-middleware.js';
import type { RequestPrincipal, RightPolicyResolver } from '../../auth/types.js';

export interface UserAdminRepository {
  list(companyId: string): Promise<unknown[]>;
  create(companyId: string, input: { username: string; displayName: string; roleName: string }, principal: RequestPrincipal): Promise<unknown>;
  update(companyId: string, id: string, input: { active?: boolean; displayName?: string }, principal: RequestPrincipal): Promise<unknown>;
}

export function usersRouter(repository: UserAdminRepository, policies: RightPolicyResolver) {
  const router = Router();
  const allowed = (principal: RequestPrincipal) => { if (!policies.allows(principal, 'users', 'View')) throw new Error('User administration is not allowed'); };
  router.get('/', async (request, response, next) => { try { const principal = getPrincipal(request); allowed(principal); response.json({ rows: await repository.list(principal.company.id) }); } catch (error) { next(error); } });
  router.post('/', async (request, response, next) => { try { const principal = getPrincipal(request); if (!policies.allows(principal, 'users', 'Add')) throw new Error('User creation is not allowed'); if (!request.body?.username?.trim() || !request.body?.displayName?.trim()) throw new Error('Username and display name are required'); response.status(201).json(await repository.create(principal.company.id, request.body, principal)); } catch (error) { next(error); } });
  router.patch('/:id', async (request, response, next) => { try { const principal = getPrincipal(request); if (!policies.allows(principal, 'users', 'Edit')) throw new Error('User editing is not allowed'); response.json(await repository.update(principal.company.id, request.params.id, request.body, principal)); } catch (error) { next(error); } });
  return router;
}
