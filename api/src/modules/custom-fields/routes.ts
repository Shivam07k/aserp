import { Router } from 'express';
import { getPrincipal } from '../../auth/auth-middleware.js';
import type { RightPolicyResolver } from '../../auth/types.js';

export interface CustomFieldRepository { list(companyId: string, resource?: string): Promise<unknown[]>; create(companyId: string, input: { resource: string; fieldKey: string; label: string; valueType: string; required?: boolean }): Promise<unknown>; }

export function customFieldsRouter(repository: CustomFieldRepository, policies: RightPolicyResolver) {
  const router = Router();
  router.get('/', async (request, response, next) => { try { const principal = getPrincipal(request); if (!policies.allows(principal, 'settings', 'View')) throw new Error('Custom-field access is not allowed'); response.json({ rows: await repository.list(principal.company.id, typeof request.query.resource === 'string' ? request.query.resource : undefined) }); } catch (error) { next(error); } });
  router.post('/', async (request, response, next) => { try { const principal = getPrincipal(request); if (!policies.allows(principal, 'settings', 'Edit')) throw new Error('Custom-field editing is not allowed'); response.status(201).json(await repository.create(principal.company.id, request.body)); } catch (error) { next(error); } });
  return router;
}
