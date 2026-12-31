create table erp.document_type (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references erp.company(id),
  code text not null,
  name text not null,
  direction text not null,
  creates_bill boolean not null default false,
  requires_party boolean not null default false,
  stock_effect text not null default 'none',
  approval_required boolean not null default false,
  active boolean not null default true,
  unique (company_id, code),
  constraint document_direction_allowed check (direction in ('inward', 'outward', 'neutral')),
  constraint document_stock_effect_allowed check (stock_effect in ('none', 'inward', 'outward', 'transfer', 'adjustment'))
);

create table erp.document_series (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references erp.company(id),
  document_type_id uuid not null references erp.document_type(id),
  financial_year_id uuid not null references erp.financial_year(id),
  prefix text not null default '',
  next_number bigint not null default 1,
  unique (document_type_id, financial_year_id),
  constraint document_series_next_positive check (next_number > 0)
);

create table erp.document_header (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references erp.company(id),
  document_type_id uuid not null references erp.document_type(id),
  financial_year_id uuid not null references erp.financial_year(id),
  series_id uuid references erp.document_series(id),
  document_date date not null,
  status text not null default 'draft',
  version integer not null default 0,
  document_number text,
  party_id uuid references erp.party(id),
  place_of_supply_state_code text,
  ship_to_snapshot jsonb,
  tax_snapshot jsonb,
  charges jsonb not null default '[]'::jsonb,
  round_off numeric(20, 6) not null default 0,
  due_date date,
  parent_document_id uuid references erp.document_header(id),
  cancel_reason text,
  custom_data jsonb not null default '{}'::jsonb,
  created_by uuid references erp.app_user(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  posted_at timestamptz,
  cancelled_at timestamptz,
  constraint document_status_allowed check (status in ('draft', 'posted', 'cancelled')),
  constraint document_version_non_negative check (version >= 0),
  constraint document_cancel_reason_required check (status <> 'cancelled' or length(trim(coalesce(cancel_reason, ''))) > 0)
);

create unique index document_number_unique_idx
  on erp.document_header(company_id, document_type_id, financial_year_id, document_number)
  where document_number is not null;

create table erp.document_line (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references erp.document_header(id) on delete cascade,
  line_number integer not null,
  item_id uuid not null references erp.item(id),
  item_snapshot jsonb not null,
  hsn_code text,
  unit_code text not null,
  quantity numeric(20, 8) not null,
  rate numeric(20, 8) not null,
  discount_percent numeric(9, 6) not null default 0,
  tax_snapshot jsonb,
  source_line_id uuid references erp.document_line(id),
  custom_data jsonb not null default '{}'::jsonb,
  unique (document_id, line_number),
  constraint document_line_quantity_positive check (quantity > 0),
  constraint document_line_rate_non_negative check (rate >= 0),
  constraint document_line_discount_range check (discount_percent between 0 and 100)
);

create index document_header_lookup_idx on erp.document_header(company_id, document_date desc, status);
create index document_line_item_idx on erp.document_line(item_id, document_id);
