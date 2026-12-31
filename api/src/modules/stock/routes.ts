import { Router } from 'express';
import { getPrincipal } from '../../auth/auth-middleware.js';
import type { RightPolicyResolver } from '../../auth/types.js';
import { createStockService, type StockRepository } from './commands.js';

export function stockRouter(repository: StockRepository, policies: RightPolicyResolver) {
  const router = Router();
  const service = createStockService(repository, policies);
  router.post('/', async (request, response, next) => {
    try { response.status(201).json(await service.post(getPrincipal(request), request.body.itemId, request.body.godownId, { direction: request.body.direction, quantity: request.body.quantity, rate: request.body.rate }, request.body.negativePolicy ?? 'Block')); } catch (error) { next(error); }
  });
  return router;
}
