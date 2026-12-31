create table erp.custom_field_definition (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references erp.company(id),
  resource text not null,
  field_key text not null,
  label text not null,
  value_type text not null,
  required boolean not null default false,
  active boolean not null default true,
  unique (company_id, resource, field_key),
  constraint custom_field_type_allowed check (value_type in ('text', 'integer', 'decimal', 'boolean', 'date', 'json'))
);

create table erp.print_template (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references erp.company(id),
  resource text not null,
  name text not null,
  layout jsonb not null default '{}'::jsonb,
  active boolean not null default true,
  unique (company_id, resource, name)
);

create index custom_field_resource_idx on erp.custom_field_definition(company_id, resource, active);
create index print_template_resource_idx on erp.print_template(company_id, resource, active);
