import { requireRight } from '../../auth/require-right.js';
import { filterFields } from '../../auth/field-filter.js';
import type { RequestPrincipal, RightPolicyResolver } from '../../auth/types.js';

export interface ReportRow extends Record<string, unknown> { sourceId: string; }
export interface ReportRepository { run(companyId: string, report: string, filters: Record<string, unknown>): Promise<ReportRow[]>; }

export function createReportService(repository: ReportRepository, policies: RightPolicyResolver) {
  return {
    async run(principal: RequestPrincipal, report: string, filters: Record<string, unknown>) {
      requireRight(principal, 'reports', 'View', policies);
      const rows = await repository.run(principal.company.id, report, filters);
      return filterFields(principal, 'reports', rows, policies);
    },
    async export(principal: RequestPrincipal, report: string, filters: Record<string, unknown>) {
      requireRight(principal, 'reports', 'Export', policies);
      const rows = await repository.run(principal.company.id, report, filters);
      return filterFields(principal, 'reports', rows, policies);
    },
  };
}
