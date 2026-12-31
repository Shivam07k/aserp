do $$
declare
  v_company_id uuid;
  v_admin_role_id uuid;
  v_admin_user_id uuid;
  v_financial_year_id uuid;
begin
  select id into v_company_id from erp.company where name = 'AsErp Demo Company' limit 1;
  if v_company_id is null then
    insert into erp.company (name, jurisdiction_code, base_currency_code, timezone, financial_year_profile)
    values ('AsErp Demo Company', 'IN', 'INR', 'Asia/Kolkata', 'APR_MAR')
    returning id into v_company_id;
  end if;

  insert into erp.company_tax_registration (company_id, gstin, state_code)
  values (v_company_id, '27AAPFU0939F1ZV', '27')
  on conflict (company_id) do nothing;

  select id into v_financial_year_id
  from erp.financial_year
  where company_id = v_company_id and code = 'FY2026-27';
  if v_financial_year_id is null then
    insert into erp.financial_year (company_id, code, starts_on, ends_on)
    values (v_company_id, 'FY2026-27', '2026-04-01', '2027-03-31')
    returning id into v_financial_year_id;
  end if;

  insert into erp.accounting_period (company_id, financial_year_id, starts_on, ends_on)
  values (v_company_id, v_financial_year_id, '2026-04-01', '2027-03-31')
  on conflict (company_id, financial_year_id, starts_on) do nothing;

  insert into erp.config_version (company_id) values (v_company_id)
  on conflict (company_id) do nothing;

  select id into v_admin_role_id from erp.role where company_id = v_company_id and name = 'Admin';
  if v_admin_role_id is null then
    insert into erp.role (company_id, name) values (v_company_id, 'Admin') returning id into v_admin_role_id;
  end if;

  select id into v_admin_user_id from erp.app_user where company_id = v_company_id and username = 'admin';
  if v_admin_user_id is null then
    insert into erp.app_user (company_id, username, display_name, active)
    values (v_company_id, 'admin', 'Administrator', true)
    returning id into v_admin_user_id;
  end if;

  insert into erp.user_role (user_id, role_id) values (v_admin_user_id, v_admin_role_id)
  on conflict do nothing;

  insert into erp.role_permission (role_id, permission_id)
  select v_admin_role_id, id from erp.permission
  on conflict do nothing;

  insert into erp.setting_value (company_id, setting_key, scope_type, value)
  values
    (v_company_id, 'stock.negative_policy', 'company', '"Block"'::jsonb),
    (v_company_id, 'sales.max_discount_percent', 'company', '100'::jsonb),
    (v_company_id, 'system.approvals_enabled', 'company', 'false'::jsonb)
  on conflict do nothing;

  insert into erp.godown (company_id, code, name)
  values (v_company_id, 'MAIN', 'Main')
  on conflict (company_id, code) do nothing;

  insert into erp.unit (company_id, code, name, decimals)
  values
    (v_company_id, 'PCS', 'Pieces', 0),
    (v_company_id, 'BOX', 'Box', 0),
    (v_company_id, 'KG', 'Kilogram', 3),
    (v_company_id, 'MTR', 'Metre', 3)
  on conflict (company_id, code) do nothing;

  insert into erp.document_type (company_id, code, name, direction, creates_bill, requires_party, stock_effect)
  values
    (v_company_id, 'sales-invoice', 'Sales Invoice', 'outward', true, true, 'outward'),
    (v_company_id, 'purchase-bill', 'Purchase Bill', 'inward', true, true, 'inward')
  on conflict (company_id, code) do nothing;

  insert into erp.account_group (company_id, code, name, nature)
  values
    (v_company_id, 'CASH', 'Cash', 'asset'),
    (v_company_id, 'SALES', 'Sales', 'income'),
    (v_company_id, 'PURCHASES', 'Purchases', 'expense')
  on conflict (company_id, code) do nothing;

  insert into erp.ledger (company_id, account_group_id, code, name)
  select v_company_id, ag.id, seed.code, seed.name
  from (values ('CASH-MAIN', 'Cash'), ('SALES-GENERAL', 'Sales'), ('PURCHASES-GENERAL', 'Purchases')) as seed(code, name)
  join erp.account_group ag on ag.company_id = v_company_id and ag.code = case seed.code when 'CASH-MAIN' then 'CASH' when 'SALES-GENERAL' then 'SALES' else 'PURCHASES' end
  on conflict (company_id, code) do nothing;
end
$$;
