-- Reverses 20261225000000_historical_provenance.sql. Take a backup first.
-- Refuses to run while imported records, or records that rely on the new nullable columns, exist.
begin;

do $$ begin
  if exists (select 1 from public.martyrs where import_batch_id is not null) then
    raise exception 'Imported records exist. Roll back each batch first.';
  end if;
  if exists (select 1 from public.martyrs where name_en is null or location_district is null or location_upazila is null or incident_description is null) then
    raise exception 'Some records have null values that the old schema does not allow.';
  end if;
end $$;

drop function if exists public.import_historical_batch(jsonb, uuid, boolean);
drop function if exists public.rollback_historical_batch(uuid, boolean);

drop policy if exists "Authenticated users can submit records" on public.martyrs;
create policy "Authenticated users can submit records"
on public.martyrs for insert to authenticated
with check (submitted_by = (select auth.uid()) and verification_status = 'PENDING');

alter table public.evidence_sources
  drop column if exists source_registry_id, drop column if exists page_number, drop column if exists gazette_reference,
  drop column if exists extraction_method, drop column if exists accessed_on, drop column if exists original_fields,
  drop column if exists import_batch_id;
alter table public.martyrs
  drop constraint if exists martyrs_has_a_name,
  drop constraint if exists martyrs_victim_categories_valid,
  drop column if exists birth_date, drop column if exists death_date, drop column if exists victim_categories,
  drop column if exists source_record_id, drop column if exists import_batch_id;
alter table public.martyrs
  alter column name_en set not null, alter column location_district set not null,
  alter column location_upazila set not null, alter column incident_description set not null;

-- Import history is dropped with the tables.
drop table if exists public.import_audit_logs;
drop table if exists public.import_batches;

commit;
