import { Router } from 'express';
import { getPrincipal } from '../../auth/auth-middleware.js';
import type { RightPolicyResolver } from '../../auth/types.js';
import { createMasterService, type MasterRecord, type MasterRepository } from './service.js';

export function masterRouter<T extends MasterRecord>(resource: string, repository: MasterRepository<T>, policies: RightPolicyResolver) {
  const router = Router();
  const service = createMasterService(resource, repository, policies);

  router.get('/', async (request, response, next) => {
    try { response.json({ rows: await service.list(getPrincipal(request), typeof request.query.q === 'string' ? request.query.q : undefined) }); } catch (error) { next(error); }
  });
  router.post('/', async (request, response, next) => {
    try { response.status(201).json(await service.create(getPrincipal(request), request.body)); } catch (error) { next(error); }
  });
  router.patch('/:id', async (request, response, next) => {
    try { response.json(await service.update(getPrincipal(request), request.params.id, request.body)); } catch (error) { next(error); }
  });
  router.post('/import/validate', async (request, response, next) => {
    try { response.json(await service.validateImport(getPrincipal(request), request.body?.rows ?? [])); } catch (error) { next(error); }
  });
  router.post('/import/commit', async (request, response, next) => {
    try { response.status(201).json({ rows: await service.commitImport(getPrincipal(request), request.body?.rows ?? []) }); } catch (error) { next(error); }
  });
  return router;
}
