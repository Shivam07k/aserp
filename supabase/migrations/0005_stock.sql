create table erp.stock_movement (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references erp.company(id),
  item_id uuid not null references erp.item(id),
  godown_id uuid not null references erp.godown(id),
  party_id uuid references erp.party(id),
  effective_at timestamptz not null,
  sequence bigint not null,
  lot_code text,
  direction text not null,
  quantity numeric(20, 8) not null,
  rate numeric(20, 8) not null default 0,
  average_cost numeric(20, 8) not null default 0,
  source_document_id uuid references erp.document_header(id),
  source_line_id uuid references erp.document_line(id),
  created_at timestamptz not null default now(),
  constraint stock_direction_allowed check (direction in ('in', 'out', 'transfer_in', 'transfer_out', 'adjustment_in', 'adjustment_out')),
  constraint stock_quantity_positive check (quantity > 0),
  constraint stock_rate_non_negative check (rate >= 0 and average_cost >= 0),
  unique (company_id, item_id, godown_id, effective_at, sequence, id)
);

create index stock_movement_chronological_idx
  on erp.stock_movement(company_id, item_id, godown_id, effective_at, sequence);
create index stock_movement_source_idx on erp.stock_movement(source_document_id, source_line_id);
