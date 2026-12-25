-- Additive migration for historical imports. Run after supabase/schema.sql.
-- Deletes and rewrites no existing data. Rollback: supabase/rollback/20261225000000_historical_provenance.down.sql
begin;

create table if not exists public.import_batches (
  id uuid primary key,
  label text not null,
  imported_by uuid not null references public.profiles (id) on delete restrict,
  record_count integer not null default 0,
  created_at timestamptz not null default now(),
  rolled_back_at timestamptz
);

create table if not exists public.import_audit_logs (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null references public.import_batches (id) on delete restrict,
  action text not null,
  detail jsonb not null,
  created_at timestamptz not null default now()
);

-- Source lists often give only a Bengali name and no location. Allow null instead of placeholders.
alter table public.martyrs alter column name_en drop not null;
alter table public.martyrs alter column location_district drop not null;
alter table public.martyrs alter column location_upazila drop not null;
alter table public.martyrs alter column incident_description drop not null;
alter table public.martyrs drop constraint if exists martyrs_has_a_name;
alter table public.martyrs add constraint martyrs_has_a_name
  check (coalesce(trim(name_en), '') <> '' or coalesce(trim(name_bn), '') <> '');

alter table public.martyrs add column if not exists birth_date date;
alter table public.martyrs add column if not exists death_date date;
alter table public.martyrs add column if not exists victim_categories text[] not null default '{UNCERTAIN}';
alter table public.martyrs add column if not exists source_record_id text;
alter table public.martyrs add column if not exists import_batch_id uuid references public.import_batches (id) on delete restrict;
alter table public.martyrs drop constraint if exists martyrs_victim_categories_valid;
alter table public.martyrs add constraint martyrs_victim_categories_valid check (
  cardinality(victim_categories) > 0
  and victim_categories <@ array['CIVILIAN_GENOCIDE_VICTIM', 'FREEDOM_FIGHTER', 'MARTYRED_INTELLECTUAL', 'OTHER_WARTIME', 'UNCERTAIN']
);
create unique index if not exists martyrs_source_record_id_key on public.martyrs (source_record_id) where source_record_id is not null;
create index if not exists martyrs_import_batch_idx on public.martyrs (import_batch_id);

alter table public.evidence_sources add column if not exists source_registry_id text;
alter table public.evidence_sources add column if not exists page_number text;
alter table public.evidence_sources add column if not exists gazette_reference text;
alter table public.evidence_sources add column if not exists extraction_method text;
alter table public.evidence_sources add column if not exists accessed_on date;
alter table public.evidence_sources add column if not exists original_fields jsonb;
alter table public.evidence_sources add column if not exists import_batch_id uuid references public.import_batches (id) on delete restrict;

alter table public.import_batches enable row level security;
alter table public.import_audit_logs enable row level security;

-- Reviewers may read import history. No insert/update/delete policies: API users cannot write it.
drop policy if exists "Reviewers can read import batches" on public.import_batches;
create policy "Reviewers can read import batches" on public.import_batches for select to authenticated
using (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.is_reviewer));
drop policy if exists "Reviewers can read import audit logs" on public.import_audit_logs;
create policy "Reviewers can read import audit logs" on public.import_audit_logs for select to authenticated
using (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.is_reviewer));

-- Same rule as before, plus: contributors cannot claim to be part of an import.
drop policy if exists "Authenticated users can submit records" on public.martyrs;
create policy "Authenticated users can submit records"
on public.martyrs for insert to authenticated
with check (
  submitted_by = (select auth.uid()) and verification_status = 'PENDING'
  and import_batch_id is null and source_record_id is null
);

-- One call is one transaction: either the whole batch is stored or none of it.
create or replace function public.import_historical_batch(p_payload jsonb, p_importer uuid, p_dry_run boolean default true)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  batch uuid := (p_payload ->> 'batch_id')::uuid;
  item jsonb;
  source jsonb;
  new_id uuid;
  inserted integer := 0;
  skipped integer := 0;
begin
  if not exists (select 1 from public.profiles p where p.id = p_importer and not p.is_reviewer) then
    raise exception 'The importer must be an existing profile that is not a reviewer';
  end if;
  if batch is null or coalesce(jsonb_typeof(p_payload -> 'records'), '') <> 'array'
     or jsonb_array_length(p_payload -> 'records') not between 1 and 5000 then
    raise exception 'Payload needs a batch_id and 1 to 5000 records';
  end if;

  begin
    insert into public.import_batches (id, label, imported_by) values (batch, coalesce(p_payload ->> 'label', 'import'), p_importer);

    for item in select * from jsonb_array_elements(p_payload -> 'records') loop
      if coalesce(item ->> 'source_record_id', '') = '' then
        raise exception 'A record has no source_record_id';
      end if;
      if coalesce(jsonb_typeof(item -> 'evidence'), '') <> 'array' or jsonb_array_length(item -> 'evidence') = 0 then
        raise exception 'Record % has no evidence', item ->> 'source_record_id';
      end if;
      if exists (select 1 from public.martyrs m where m.source_record_id = item ->> 'source_record_id') then
        skipped := skipped + 1;
        continue;
      end if;

      insert into public.martyrs (
        event_id, name_en, name_bn, father_name, mother_name, location_district, location_upazila, location_village,
        birth_date, death_date, incident_date, incident_description, victim_categories,
        verification_status, submitted_by, source_record_id, import_batch_id
      ) values (
        'bangladesh-1971', item ->> 'name_en', item ->> 'name_bn', item ->> 'father_name', item ->> 'mother_name',
        item ->> 'location_district', item ->> 'location_upazila', item ->> 'location_village',
        (item ->> 'birth_date')::date, (item ->> 'death_date')::date, (item ->> 'incident_date')::date,
        item ->> 'incident_description',
        array(select jsonb_array_elements_text(item -> 'victim_categories')),
        'PENDING', p_importer, item ->> 'source_record_id', batch
      ) returning id into new_id;

      for source in select * from jsonb_array_elements(item -> 'evidence') loop
        if coalesce(source ->> 'source_registry_id', '') = '' or coalesce(source ->> 'accessed_on', '') = '' then
          raise exception 'Record % has untraceable evidence', item ->> 'source_record_id';
        end if;
        insert into public.evidence_sources (
          martyr_id, title, source_organization, source_type, citation_text, url, submitted_by,
          source_registry_id, page_number, gazette_reference, extraction_method, accessed_on, original_fields, import_batch_id
        ) values (
          new_id, source ->> 'title', source ->> 'source_organization', (source ->> 'source_type')::public.evidence_type,
          source ->> 'citation_text', source ->> 'url', p_importer,
          source ->> 'source_registry_id', source ->> 'page_number', source ->> 'gazette_reference',
          source ->> 'extraction_method', (source ->> 'accessed_on')::date, source -> 'original_fields', batch
        );
      end loop;

      insert into public.audit_logs (martyr_id, actor_id, action, detail)
      values (new_id, p_importer, 'Imported from historical source', 'Awaiting editorial review. Import batch ' || batch);
      inserted := inserted + 1;
    end loop;

    update public.import_batches set record_count = inserted where id = batch;
    insert into public.import_audit_logs (batch_id, action, detail)
    values (batch, 'IMPORT', jsonb_build_object('inserted', inserted, 'skipped_existing', skipped));

    if p_dry_run then
      raise exception using errcode = 'P9999';
    end if;
  exception when sqlstate 'P9999' then
    null; -- dry run: everything inside this block has been undone
  end;

  return jsonb_build_object('batch_id', batch, 'dry_run', p_dry_run, 'inserted', inserted, 'skipped_existing', skipped);
end;
$$;

-- Removes a batch only while nobody has worked on its records.
create or replace function public.rollback_historical_batch(p_batch uuid, p_dry_run boolean default true)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  importer uuid;
  total integer;
  touched integer;
begin
  select b.imported_by into importer from public.import_batches b where b.id = p_batch and b.rolled_back_at is null for update;
  if importer is null then
    raise exception 'No active batch %', p_batch;
  end if;
  lock table public.martyrs, public.evidence_sources, public.verification_votes, public.audit_logs in share row exclusive mode;

  select count(*), count(*) filter (where
      m.verification_status <> 'PENDING'
      or m.updated_at <> m.created_at
      or exists (select 1 from public.verification_votes v where v.martyr_id = m.id)
      or exists (select 1 from public.evidence_sources e where e.martyr_id = m.id and e.import_batch_id is distinct from p_batch)
      or (select count(*) from public.audit_logs a where a.martyr_id = m.id) > 1
    )
  into total, touched
  from public.martyrs m where m.import_batch_id = p_batch and m.submitted_by = importer;

  if touched > 0 then
    raise exception '% of % records have been reviewed or edited; resolve them by hand', touched, total;
  end if;

  if not p_dry_run then
    delete from public.martyrs m where m.import_batch_id = p_batch and m.submitted_by = importer;
    update public.import_batches set rolled_back_at = now() where id = p_batch;
    insert into public.import_audit_logs (batch_id, action, detail)
    values (p_batch, 'ROLLBACK', jsonb_build_object('deleted', total));
  end if;

  return jsonb_build_object('batch_id', p_batch, 'dry_run', p_dry_run, 'records', total);
end;
$$;

-- Administrators only (SQL Editor or a server-side service role). Never callable with the anon key.
revoke all on function public.import_historical_batch(jsonb, uuid, boolean) from public, anon, authenticated;
revoke all on function public.rollback_historical_batch(uuid, boolean) from public, anon, authenticated;
grant execute on function public.import_historical_batch(jsonb, uuid, boolean) to service_role;
grant execute on function public.rollback_historical_batch(uuid, boolean) to service_role;

commit;
