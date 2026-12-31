import { Router } from 'express';
import { getPrincipal } from '../../auth/auth-middleware.js';
import type { RightPolicyResolver } from '../../auth/types.js';
import { createReportService, type ReportRepository } from './service.js';

export function reportRouter(repository: ReportRepository, policies: RightPolicyResolver) {
  const router = Router();
  const service = createReportService(repository, policies);
  const reports = ['/stock/summary', '/stock/ledger', '/sales', '/purchases', '/accounts/trial-balance', '/gst/summary'];
  for (const path of reports) {
    const report = path.slice(1);
    router.get(path, async (request, response, next) => { try { response.json({ rows: await service.run(getPrincipal(request), report, request.query as Record<string, unknown>) }); } catch (error) { next(error); } });
    router.get(`${path}/export`, async (request, response, next) => { try { const rows = await service.export(getPrincipal(request), report, request.query as Record<string, unknown>); if (request.query.format === 'csv') { response.type('text/csv').send(toCsv(rows)); return; } response.json({ rows }); } catch (error) { next(error); } });
  }
  return router;
}

function toCsv(rows: Array<Partial<Record<string, unknown>>>): string {
  if (!rows.length) return '';
  const columns = [...new Set(rows.flatMap((row) => Object.keys(row)))];
  const quote = (value: unknown) => `"${String(value ?? '').replaceAll('"', '""')}"`;
  return [columns.map(quote).join(','), ...rows.map((row) => columns.map((column) => quote(row[column])).join(','))].join('\n');
}
