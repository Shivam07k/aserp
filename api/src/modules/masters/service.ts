import { requireRight } from '../../auth/require-right.js';
import type { RequestPrincipal, RightPolicyResolver } from '../../auth/types.js';
import { validateUniqueCodes, type ImportRow, type ImportValidationResult } from './import-validation.js';

export interface MasterRecord { id: string; code: string; name: string; active: boolean; }

export interface MasterRepository<T extends MasterRecord> {
  list(companyId: string, query?: string): Promise<T[]>;
  create(companyId: string, value: Omit<T, 'id'>, principal: RequestPrincipal): Promise<T>;
  update(companyId: string, id: string, value: Partial<Omit<T, 'id'>>, principal: RequestPrincipal): Promise<T>;
  isUsed(companyId: string, id: string): Promise<boolean>;
  commitImport(companyId: string, rows: Array<ImportRow<Omit<T, 'id'>>>, principal: RequestPrincipal): Promise<T[]>;
}

export function createMasterService<T extends MasterRecord>(resource: string, repository: MasterRepository<T>, policies: RightPolicyResolver) {
  return {
    async list(principal: RequestPrincipal, query?: string) {
      requireRight(principal, resource, 'View', policies);
      return repository.list(principal.company.id, query);
    },
    async create(principal: RequestPrincipal, value: Omit<T, 'id'>) {
      requireRight(principal, resource, 'Add', policies);
      if (!value.code.trim() || !value.name.trim()) throw new Error('Master code and name are required');
      return repository.create(principal.company.id, value, principal);
    },
    async update(principal: RequestPrincipal, id: string, value: Partial<Omit<T, 'id'>>) {
      requireRight(principal, resource, 'Edit', policies);
      return repository.update(principal.company.id, id, value, principal);
    },
    async validateImport(principal: RequestPrincipal, rows: Array<ImportRow<Omit<T, 'id'>>>): Promise<ImportValidationResult<Omit<T, 'id'>>> {
      requireRight(principal, resource, 'Add', policies);
      return validateUniqueCodes(rows, (value) => value.code);
    },
    async commitImport(principal: RequestPrincipal, rows: Array<ImportRow<Omit<T, 'id'>>>) {
      requireRight(principal, resource, 'Add', policies);
      const validation = validateUniqueCodes(rows, (value) => value.code);
      if (validation.errors.length) throw new Error(`Import contains ${validation.errors.length} invalid row(s)`);
      return repository.commitImport(principal.company.id, validation.validRows, principal);
    },
  };
}
