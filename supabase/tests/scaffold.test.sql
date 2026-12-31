begin;
select plan(1);
select ok(true, 'Supabase pgTAP harness is available');
select * from finish();
rollback;
