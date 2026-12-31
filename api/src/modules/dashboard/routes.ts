import { Router } from 'express';
import { getPrincipal } from '../../auth/auth-middleware.js';
import type { RightPolicyResolver } from '../../auth/types.js';
import type { ReportRepository } from '../reports/service.js';

export function dashboardRouter(repository: ReportRepository, policies: RightPolicyResolver) {
  const router = Router();
  router.get('/', async (request, response, next) => {
    try {
      const principal = getPrincipal(request);
      if (!policies.allows(principal, 'dashboard', 'View')) throw new Error('Dashboard access is not allowed');
      const [stock, sales, purchases] = await Promise.all([repository.run(principal.company.id, 'stock/summary', {}), repository.run(principal.company.id, 'sales', {}), repository.run(principal.company.id, 'purchases', {})]);
      response.json({ refreshedAt: new Date().toISOString(), cards: { stockRows: stock.length, salesDocuments: sales.length, purchaseDocuments: purchases.length } });
    } catch (error) { next(error); }
  });
  return router;
}
