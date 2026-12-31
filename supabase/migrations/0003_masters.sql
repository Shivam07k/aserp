create table erp.unit (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references erp.company(id),
  code text not null,
  name text not null,
  decimals smallint not null default 2,
  active boolean not null default true,
  unique (company_id, code),
  constraint unit_decimals_allowed check (decimals between 0 and 6)
);

create table erp.item_category (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references erp.company(id),
  code text not null,
  name text not null,
  active boolean not null default true,
  unique (company_id, code)
);

create table erp.hsn_code (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references erp.company(id),
  code text not null,
  description text not null default '',
  active boolean not null default true,
  unique (company_id, code)
);

create table erp.item (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references erp.company(id),
  code text not null,
  name text not null,
  category_id uuid references erp.item_category(id),
  hsn_id uuid references erp.hsn_code(id),
  stock_unit_id uuid not null references erp.unit(id),
  second_unit_id uuid references erp.unit(id),
  second_unit_factor numeric(20, 8),
  barcode text,
  purchase_rate numeric(20, 6) not null default 0,
  sale_rate numeric(20, 6) not null default 0,
  mrp numeric(20, 6) not null default 0,
  reorder_level numeric(20, 6) not null default 0,
  stock_item boolean not null default true,
  active boolean not null default true,
  unique (company_id, code),
  unique (company_id, barcode),
  constraint item_rates_non_negative check (purchase_rate >= 0 and sale_rate >= 0 and mrp >= 0 and reorder_level >= 0),
  constraint item_second_unit_pair check ((second_unit_id is null and second_unit_factor is null) or (second_unit_id is not null and second_unit_factor > 0))
);

create table erp.party (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references erp.company(id),
  code text not null,
  name text not null,
  is_customer boolean not null default false,
  is_supplier boolean not null default false,
  gstin text,
  gst_state_code text,
  pan text,
  phone text,
  email text,
  credit_limit numeric(20, 6) not null default 0,
  opening_balance numeric(20, 6) not null default 0,
  active boolean not null default true,
  unique (company_id, code),
  constraint party_type_required check (is_customer or is_supplier),
  constraint party_credit_non_negative check (credit_limit >= 0)
);

create table erp.party_address (
  id uuid primary key default gen_random_uuid(),
  party_id uuid not null references erp.party(id),
  address_type text not null,
  line1 text not null,
  line2 text not null default '',
  city text not null,
  state_code text not null,
  postal_code text not null,
  is_default boolean not null default false,
  constraint party_address_type_allowed check (address_type in ('billing', 'shipping'))
);

create table erp.godown (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references erp.company(id),
  code text not null,
  name text not null,
  active boolean not null default true,
  unique (company_id, code)
);

create table erp.transporter (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references erp.company(id),
  code text not null,
  name text not null,
  vehicle_number text,
  active boolean not null default true,
  unique (company_id, code)
);

create index item_barcode_idx on erp.item(company_id, barcode) where barcode is not null;
create index party_name_idx on erp.party(company_id, name);
create index party_address_party_idx on erp.party_address(party_id, address_type);
create index godown_company_active_idx on erp.godown(company_id, active);
