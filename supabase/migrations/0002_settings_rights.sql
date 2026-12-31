create table erp.setting_definition (
  key text primary key,
  value_type text not null,
  label text not null,
  help_text text not null default '',
  validation jsonb not null default '{}'::jsonb,
  control jsonb not null default '{}'::jsonb,
  constraint setting_value_type_allowed check (value_type in ('boolean', 'integer', 'decimal', 'text', 'date', 'json'))
);

create table erp.setting_value (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references erp.company(id),
  setting_key text not null references erp.setting_definition(key),
  scope_type text not null,
  scope_id uuid,
  value jsonb not null,
  effective_from date not null default current_date,
  effective_to date,
  revision bigint not null default 1,
  created_by uuid references erp.app_user(id),
  created_at timestamptz not null default now(),
  constraint setting_scope_allowed check (scope_type in ('company', 'role', 'user')),
  constraint setting_scope_id_required check ((scope_type = 'company' and scope_id is null) or (scope_type <> 'company' and scope_id is not null)),
  constraint setting_effective_dates check (effective_to is null or effective_from <= effective_to)
);

create unique index setting_value_effective_unique_idx
  on erp.setting_value(company_id, setting_key, scope_type, coalesce(scope_id, '00000000-0000-0000-0000-000000000000'::uuid), effective_from);

create table erp.field_rule (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references erp.company(id),
  role_id uuid references erp.role(id),
  user_id uuid references erp.app_user(id),
  resource text not null,
  field_name text not null,
  visible boolean not null default true,
  editable boolean not null default false,
  constraint field_rule_owner check (role_id is not null or user_id is not null)
);

create index setting_value_lookup_idx on erp.setting_value(company_id, setting_key, scope_type, effective_from desc);
create index field_rule_lookup_idx on erp.field_rule(company_id, resource, field_name);

insert into erp.permission (resource, action)
select resource, action
from (values
  ('session', 'View'), ('settings', 'View'), ('settings', 'Edit'),
  ('masters', 'View'), ('masters', 'Add'), ('masters', 'Edit'),
  ('documents', 'View'), ('documents', 'Add'), ('documents', 'Edit'),
  ('documents', 'Cancel'), ('documents', 'Approve'), ('documents', 'Print'), ('documents', 'Export'),
  ('stock', 'View'), ('reports', 'View'), ('reports', 'Export')
) as seed(resource, action)
on conflict (resource, action) do nothing;

insert into erp.setting_definition (key, value_type, label, help_text, validation, control)
values
  ('stock.negative_policy', 'text', 'Negative stock policy', 'Controls outbound stock below zero', '{"enum":["Block","Warn","Allow"]}', '{"control":"select"}'),
  ('sales.max_discount_percent', 'decimal', 'Maximum discount percent', 'Server-enforced discount limit', '{"min":0,"max":100}', '{"control":"number"}'),
  ('system.approvals_enabled', 'boolean', 'Approvals enabled', 'Require configured approval before posting', '{}', '{"control":"switch"}')
on conflict (key) do nothing;
