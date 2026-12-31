import { Router } from 'express';
import { getPrincipal } from '../../auth/auth-middleware.js';
import type { RightPolicyResolver } from '../../auth/types.js';
import { createSettingsService, type SettingsRepository } from './service.js';

export function settingsRouter(repository: SettingsRepository, policies: RightPolicyResolver) {
  const router = Router();
  const service = createSettingsService(repository, policies);

  router.get('/', async (request, response, next) => {
    try {
      response.json({ settings: await service.list(getPrincipal(request), typeof request.query.key === 'string' ? request.query.key : undefined) });
    } catch (error) {
      next(error);
    }
  });

  router.patch('/:key', async (request, response, next) => {
    try {
      await service.update(getPrincipal(request), request.params.key, request.body?.value);
      response.status(204).send();
    } catch (error) {
      next(error);
    }
  });

  return router;
}
