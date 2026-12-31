import { Router } from 'express';
import { getPrincipal } from '../../auth/auth-middleware.js';
import type { RightPolicyResolver } from '../../auth/types.js';
import { createDocumentService, type DocumentRepository } from './service.js';

export function documentRouter(repository: DocumentRepository, policies: RightPolicyResolver) {
  const router = Router();
  const service = createDocumentService(repository, policies);
  router.post('/', async (request, response, next) => { try { response.status(201).json(await service.saveDraft(getPrincipal(request), request.body)); } catch (error) { next(error); } });
  router.post('/:id/post', async (request, response, next) => { try { response.json(await service.post(getPrincipal(request), request.params.id, request.body?.expectedVersion)); } catch (error) { next(error); } });
  router.post('/:id/cancel', async (request, response, next) => { try { response.json(await service.cancel(getPrincipal(request), request.params.id, request.body?.reason ?? '', request.body?.expectedVersion)); } catch (error) { next(error); } });
  router.patch('/:id/posted', async (request, response, next) => { try { response.json(await service.editPosted(getPrincipal(request), request.params.id, request.body?.command, request.body?.reason ?? '')); } catch (error) { next(error); } });
  return router;
}
