import { Router } from 'express';
import { getPrincipal } from '../../auth/auth-middleware.js';
import type { RightPolicyResolver } from '../../auth/types.js';

export interface GstRepository { rates(companyId: string, hsnId?: string): Promise<unknown[]>; saveRate(companyId: string, input: { hsnId: string; rateBasisPoints: number; effectiveFrom: string; ruleVersion: string }): Promise<unknown>; }

export function gstRouter(repository: GstRepository, policies: RightPolicyResolver) {
  const router = Router();
  router.get('/rates', async (request, response, next) => { try { const principal = getPrincipal(request); if (!policies.allows(principal, 'gst', 'View')) throw new Error('GST access is not allowed'); response.json({ rows: await repository.rates(principal.company.id, typeof request.query.hsnId === 'string' ? request.query.hsnId : undefined) }); } catch (error) { next(error); } });
  router.post('/rates', async (request, response, next) => { try { const principal = getPrincipal(request); if (!policies.allows(principal, 'gst', 'Edit')) throw new Error('GST editing is not allowed'); response.status(201).json(await repository.saveRate(principal.company.id, request.body)); } catch (error) { next(error); } });
  return router;
}
