import { Router } from 'express';
import { getPrincipal } from '../../auth/auth-middleware.js';
import type { RightPolicyResolver } from '../../auth/types.js';
import { createAccountingService, type JournalRepository } from './service.js';

export function accountsRouter(repository: JournalRepository, policies: RightPolicyResolver) {
  const router = Router();
  const service = createAccountingService(repository, policies);
  router.post('/journals', async (request, response, next) => {
    try { response.status(201).json(await service.post(getPrincipal(request), request.body?.lines ?? [])); } catch (error) { next(error); }
  });
  return router;
}
