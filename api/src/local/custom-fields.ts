import type { Pool } from 'pg';
import type { CustomFieldRepository } from '../modules/custom-fields/routes.js';

export function createCustomFieldRepository(db: Pick<Pool, 'query'>): CustomFieldRepository {
  return {
    async list(companyId, resource) { const result = await db.query('select id, resource, field_key as "fieldKey", label, value_type as "valueType", required, active from erp.custom_field_definition where company_id = $1 and ($2::text is null or resource = $2) order by resource, label', [companyId, resource ?? null]); return result.rows; },
    async create(companyId, input) { if (!input.resource || !input.fieldKey || !input.label || !input.valueType) throw new Error('Resource, field key, label, and value type are required'); const result = await db.query('insert into erp.custom_field_definition (company_id, resource, field_key, label, value_type, required) values ($1, $2, $3, $4, $5, $6) returning id, resource, field_key as "fieldKey", label, value_type as "valueType", required, active', [companyId, input.resource, input.fieldKey, input.label, input.valueType, Boolean(input.required)]); return result.rows[0]; },
  };
}
