create extension if not exists pgcrypto;

create schema if not exists erp;

revoke all on schema erp from public;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    execute 'grant usage on schema erp to service_role';
  end if;
end
$$;

create table erp.company (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  jurisdiction_code text not null,
  base_currency_code text not null default 'INR',
  timezone text not null default 'Asia/Kolkata',
  financial_year_profile text not null default 'APR_MAR',
  active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint company_currency_v1 check (base_currency_code = 'INR'),
  constraint company_jurisdiction_required check (length(trim(jurisdiction_code)) > 0)
);

create table erp.company_tax_registration (
  company_id uuid primary key references erp.company(id),
  gstin text not null unique,
  state_code text not null,
  created_at timestamptz not null default now()
);

create table erp.financial_year (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references erp.company(id),
  code text not null,
  starts_on date not null,
  ends_on date not null,
  locked_at timestamptz,
  unique (company_id, code),
  constraint financial_year_dates check (starts_on <= ends_on)
);

create table erp.app_user (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references erp.company(id),
  username text not null,
  display_name text not null,
  identity_subject text unique,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (company_id, username)
);

create table erp.role (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references erp.company(id),
  name text not null,
  active boolean not null default true,
  unique (company_id, name)
);

create table erp.user_role (
  user_id uuid not null references erp.app_user(id),
  role_id uuid not null references erp.role(id),
  primary key (user_id, role_id)
);

create table erp.permission (
  id uuid primary key default gen_random_uuid(),
  resource text not null,
  action text not null,
  unique (resource, action),
  constraint permission_action_allowed check (action in ('View', 'Add', 'Edit', 'Cancel', 'Approve', 'Print', 'Export'))
);

create table erp.role_permission (
  role_id uuid not null references erp.role(id),
  permission_id uuid not null references erp.permission(id),
  primary key (role_id, permission_id)
);

create table erp.user_permission (
  user_id uuid not null references erp.app_user(id),
  permission_id uuid not null references erp.permission(id),
  allowed boolean not null,
  primary key (user_id, permission_id)
);

create table erp.config_version (
  company_id uuid primary key references erp.company(id),
  version bigint not null default 0,
  updated_at timestamptz not null default now(),
  constraint config_version_non_negative check (version >= 0)
);

create table erp.audit_event (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references erp.company(id),
  actor_user_id uuid references erp.app_user(id),
  request_id text,
  event_type text not null,
  entity_type text not null,
  entity_id uuid,
  before_data jsonb,
  after_data jsonb,
  occurred_at timestamptz not null default now()
);

create index app_user_company_active_idx on erp.app_user(company_id, active);
create index user_role_role_idx on erp.user_role(role_id);
create index audit_event_entity_idx on erp.audit_event(company_id, entity_type, entity_id, occurred_at desc);
