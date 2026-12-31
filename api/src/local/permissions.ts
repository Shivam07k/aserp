import type { Pool } from 'pg';
import type { PermissionRepository } from '../modules/permissions/routes.js';

export function createPermissionRepository(db: Pick<Pool, 'query'>): PermissionRepository {
  return { async list(companyId) { const result = await db.query('select r.name as role, p.resource, p.action from erp.role r join erp.user_role ur on ur.role_id = r.id join erp.role_permission rp on rp.role_id = r.id join erp.permission p on p.id = rp.permission_id where r.company_id = $1 order by r.name, p.resource, p.action', [companyId]); return result.rows; } };
}
