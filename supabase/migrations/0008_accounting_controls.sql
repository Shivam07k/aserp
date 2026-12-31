create table erp.accounting_period (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references erp.company(id),
  financial_year_id uuid not null references erp.financial_year(id),
  starts_on date not null,
  ends_on date not null,
  status text not null default 'open',
  closed_at timestamptz,
  closed_by uuid references erp.app_user(id),
  close_reason text,
  reopened_at timestamptz,
  reopened_by uuid references erp.app_user(id),
  reopen_reason text,
  unique (company_id, financial_year_id, starts_on),
  constraint accounting_period_status_allowed check (status in ('open', 'closing', 'closed')),
  constraint accounting_period_dates check (starts_on <= ends_on),
  constraint accounting_period_close_reason check (status <> 'closed' or length(trim(coalesce(close_reason, ''))) > 0)
);

create table erp.posting_mapping (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references erp.company(id),
  purpose text not null,
  debit_ledger_id uuid references erp.ledger(id),
  credit_ledger_id uuid references erp.ledger(id),
  tax_ledger_id uuid references erp.ledger(id),
  active boolean not null default true,
  unique (company_id, purpose)
);

create table erp.ledger_opening (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references erp.company(id),
  financial_year_id uuid not null references erp.financial_year(id),
  ledger_id uuid not null references erp.ledger(id),
  debit_minor bigint not null default 0,
  credit_minor bigint not null default 0,
  source_key text not null,
  unique (company_id, financial_year_id, ledger_id),
  unique (company_id, source_key),
  constraint ledger_opening_non_negative check (debit_minor >= 0 and credit_minor >= 0)
);

alter table erp.journal_entry add column if not exists source_key text;
alter table erp.journal_entry add column if not exists posting_purpose text;
create unique index if not exists journal_entry_source_key_idx on erp.journal_entry(company_id, source_key) where source_key is not null;

create or replace function erp.assert_journal_balanced(p_journal_entry_id uuid)
returns void language plpgsql as $$
declare
  v_debit bigint;
  v_credit bigint;
begin
  select coalesce(sum(debit_minor), 0), coalesce(sum(credit_minor), 0)
    into v_debit, v_credit
    from erp.journal_line where journal_entry_id = p_journal_entry_id;
  if v_debit = 0 or v_debit <> v_credit then
    raise exception 'JOURNAL_NOT_BALANCED';
  end if;
end;
$$;

create or replace function erp.enforce_posted_journal_balance()
returns trigger language plpgsql as $$
begin
  if (select status from erp.journal_entry where id = new.journal_entry_id) = 'posted' then
    perform erp.assert_journal_balanced(new.journal_entry_id);
  end if;
  return new;
end;
$$;

drop trigger if exists journal_line_balance_trigger on erp.journal_line;
create constraint trigger journal_line_balance_trigger
after insert or update on erp.journal_line
deferrable initially deferred
for each row execute function erp.enforce_posted_journal_balance();

create index accounting_period_lookup_idx on erp.accounting_period(company_id, starts_on, ends_on, status);
create index posting_mapping_lookup_idx on erp.posting_mapping(company_id, purpose, active);
