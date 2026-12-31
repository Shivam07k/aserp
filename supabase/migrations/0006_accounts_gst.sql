create table erp.account_group (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references erp.company(id),
  code text not null,
  name text not null,
  nature text not null,
  unique (company_id, code),
  constraint account_group_nature_allowed check (nature in ('asset', 'liability', 'income', 'expense', 'equity'))
);

create table erp.ledger (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references erp.company(id),
  account_group_id uuid not null references erp.account_group(id),
  party_id uuid references erp.party(id),
  code text not null,
  name text not null,
  active boolean not null default true,
  unique (company_id, code)
);

create unique index ledger_party_unique_idx on erp.ledger(party_id) where party_id is not null;

create table erp.journal_entry (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references erp.company(id),
  financial_year_id uuid not null references erp.financial_year(id),
  entry_date date not null,
  source_document_id uuid references erp.document_header(id),
  status text not null default 'posted',
  narration text not null default '',
  created_by uuid references erp.app_user(id),
  created_at timestamptz not null default now(),
  constraint journal_status_allowed check (status in ('draft', 'posted', 'reversed'))
);

create table erp.journal_line (
  id uuid primary key default gen_random_uuid(),
  journal_entry_id uuid not null references erp.journal_entry(id) on delete cascade,
  ledger_id uuid not null references erp.ledger(id),
  debit_minor bigint not null default 0,
  credit_minor bigint not null default 0,
  line_narration text not null default '',
  constraint journal_line_non_negative check (debit_minor >= 0 and credit_minor >= 0),
  constraint journal_line_one_side check ((debit_minor > 0 and credit_minor = 0) or (credit_minor > 0 and debit_minor = 0))
);

create table erp.hsn_tax_rate (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references erp.company(id),
  hsn_id uuid not null references erp.hsn_code(id),
  rate_basis_points integer not null,
  effective_from date not null,
  effective_to date,
  rule_version text not null,
  unique (company_id, hsn_id, effective_from),
  constraint hsn_tax_rate_non_negative check (rate_basis_points >= 0),
  constraint hsn_tax_rate_dates check (effective_to is null or effective_from <= effective_to)
);

create index journal_entry_source_idx on erp.journal_entry(source_document_id);
create index journal_line_ledger_idx on erp.journal_line(ledger_id, journal_entry_id);
create index hsn_tax_rate_effective_idx on erp.hsn_tax_rate(company_id, hsn_id, effective_from desc);
