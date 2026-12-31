import type { Pool } from 'pg';
import type { PrintRepository } from '../modules/print/routes.js';

export function createPrintRepository(db: Pick<Pool, 'query'>): PrintRepository {
  return {
    async document(companyId, id) {
      const header = await db.query('select id, document_number as number, document_date as "documentDate", status, party_id as "partyId", tax_snapshot as "taxSnapshot", ship_to_snapshot as "shipToSnapshot", round_off as "roundOff" from erp.document_header where company_id = $1 and id = $2', [companyId, id]);
      if (!header.rows[0]) throw new Error('Document not found');
      const lines = await db.query('select line_number as "lineNumber", item_id as "itemId", item_snapshot as "itemSnapshot", hsn_code as "hsnCode", unit_code as "unitCode", quantity, rate, discount_percent as "discountPercent", tax_snapshot as "taxSnapshot" from erp.document_line where document_id = $1 order by line_number', [id]);
      return { header: header.rows[0], lines: lines.rows };
    },
  };
}
