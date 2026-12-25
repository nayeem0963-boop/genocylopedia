-- Schema, migration, import, RLS and rollback checks. Run from the repository root
-- against a NEW EMPTY local database (never a Supabase project):
--   createdb geno_test && psql -q -d geno_test -f tests/database/migration_checks.sql
-- The roles below are cluster-wide stand-ins for Supabase's.
\set ON_ERROR_STOP on
create schema auth; create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true),'')::uuid $$;
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated; end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role bypassrls; end if;
end $$;
grant usage on schema public, auth to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
\i supabase/schema.sql
insert into auth.users values ('00000000-0000-4000-8000-000000000001'), ('00000000-0000-4000-8000-000000000002');
insert into profiles (id, display_name) values ('00000000-0000-4000-8000-000000000001', 'contributor'), ('00000000-0000-4000-8000-000000000002', 'importer');
insert into martyrs (event_id, name_en, location_district, location_upazila, incident_description, submitted_by, verification_status)
values ('bangladesh-1971', 'Fixture Existing', 'D', 'U', 'x', '00000000-0000-4000-8000-000000000001', 'VERIFIED');
\i supabase/migrations/20261225000000_historical_provenance.sql
\i supabase/migrations/20261225000000_historical_provenance.sql

create temp table fixture as select jsonb_build_object('batch_id', '00000000-0000-4000-8000-0000000000aa', 'label', 'test', 'records', jsonb_build_array(
  jsonb_build_object('source_record_id', 'fx:1', 'name_bn', 'পরীক্ষা', 'victim_categories', jsonb_build_array('UNCERTAIN'), 'evidence', jsonb_build_array(
    jsonb_build_object('title', 't', 'source_organization', 'p', 'source_type', 'OTHER', 'citation_text', 'c', 'source_registry_id', 'fx', 'accessed_on', '2026-01-01'))))) as p;
grant select on fixture to anon, authenticated;

do $$
declare p jsonb := (select p from fixture); importer uuid := '00000000-0000-4000-8000-000000000002'; bad jsonb;
begin
  perform import_historical_batch(p, importer);
  assert (select count(*) from martyrs) = 1 and (select count(*) from import_batches) = 0, 'dry run kept data';

  bad := jsonb_set(p, '{records,0,evidence}', '[]');
  begin
    perform import_historical_batch(bad, importer, false);
    raise exception 'record without evidence was accepted';
  exception when others then
    assert sqlerrm like '%has no evidence%', sqlerrm;
  end;
  assert (select count(*) from import_batches) = 0, 'failed batch left data';

  perform import_historical_batch(p, importer, false);
  assert (select count(*) from martyrs where verification_status = 'PENDING') = 1, 'not imported as pending';
  assert (import_historical_batch(jsonb_set(p, '{batch_id}', '"00000000-0000-4000-8000-0000000000bb"'), importer) ->> 'skipped_existing')::int = 1, 'duplicate not skipped';
end $$;

set role anon;
do $$ begin
  assert (select count(*) from martyrs) = 1 and (select count(*) from evidence_sources) = 0, 'pending import is public';
  begin perform import_historical_batch((select p from fixture), '00000000-0000-4000-8000-000000000002'); raise exception 'anon could import';
  exception when insufficient_privilege then null; end;
end $$;
set role authenticated;
set test.uid = '00000000-0000-4000-8000-000000000001';
do $$ begin
  insert into martyrs (event_id, name_en, submitted_by) values ('bangladesh-1971', 'Fixture Submitted', auth.uid());
  begin insert into martyrs (event_id, name_en, submitted_by, source_record_id) values ('bangladesh-1971', 'Fake', auth.uid(), 'fx:9');
    raise exception 'contributor claimed an import id';
  exception when insufficient_privilege then null; end;
  begin perform rollback_historical_batch('00000000-0000-4000-8000-0000000000aa', false); raise exception 'contributor could roll back';
  exception when insufficient_privilege then null; end;
end $$;
reset role;

do $$ begin
  begin
    update martyrs set verification_status = 'IN_REVIEW' where source_record_id = 'fx:1';
    perform rollback_historical_batch('00000000-0000-4000-8000-0000000000aa', false);
    raise exception 'rolled back a reviewed record';
  exception when others then assert sqlerrm like '%reviewed or edited%', sqlerrm; end;
  perform rollback_historical_batch('00000000-0000-4000-8000-0000000000aa', false);
  assert (select count(*) from martyrs) = 2 and (select count(*) from evidence_sources) = 0, 'rollback removed the wrong rows';
end $$;

-- The submitted fixture row has no location, so remove it before testing the down migration.
delete from martyrs where name_en = 'Fixture Submitted';
\i supabase/rollback/20261225000000_historical_provenance.down.sql
do $$ begin
  assert (select count(*) from martyrs) = 1, 'existing record lost';
  assert not exists (select 1 from information_schema.columns where table_name = 'martyrs' and column_name = 'death_date'), 'down migration incomplete';
end $$;
\echo ALL DATABASE CHECKS PASSED
