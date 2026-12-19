create extension if not exists pgcrypto;

do $$ begin
  create type public.verification_status as enum ('VERIFIED', 'IN_REVIEW', 'PENDING', 'DISPUTED', 'REJECTED');
exception when duplicate_object then null;
end $$;

do $$ begin
  create type public.evidence_type as enum ('ARCHIVE', 'GOVERNMENT', 'NEWS', 'ORAL_HISTORY', 'BOOK', 'OTHER');
exception when duplicate_object then null;
end $$;

do $$ begin
  create type public.vote_decision as enum ('CORROBORATE', 'NEEDS_INFO', 'FLAG');
exception when duplicate_object then null;
end $$;

create table if not exists public.events (
  id text primary key,
  slug text not null unique,
  name text not null,
  region text not null,
  start_year integer not null,
  end_year integer not null,
  summary text not null,
  status text not null default 'ACTIVE' check (status in ('ACTIVE', 'ARCHIVED')),
  created_at timestamptz not null default now(),
  check (start_year <= end_year)
);

insert into public.events (id, slug, name, region, start_year, end_year, summary, status)
values (
  'bangladesh-1971',
  'bangladesh-1971',
  'Bangladesh Liberation War',
  'Bangladesh',
  1971,
  1971,
  'An evidence-based, community-reviewed archive of people affected during the 1971 Liberation War.',
  'ACTIVE'
)
on conflict (id) do update set
  slug = excluded.slug,
  name = excluded.name,
  region = excluded.region,
  start_year = excluded.start_year,
  end_year = excluded.end_year,
  summary = excluded.summary,
  status = excluded.status;

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null,
  affiliation text,
  is_reviewer boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.martyrs (
  id uuid primary key default gen_random_uuid(),
  event_id text not null references public.events (id) on delete restrict,
  name_en text not null,
  name_bn text,
  father_name text,
  mother_name text,
  location_district text not null,
  location_upazila text not null,
  location_village text,
  incident_date date,
  incident_description text not null,
  verification_status public.verification_status not null default 'PENDING',
  submitted_by uuid not null references public.profiles (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.evidence_sources (
  id uuid primary key default gen_random_uuid(),
  martyr_id uuid not null references public.martyrs (id) on delete cascade,
  title text not null,
  source_organization text not null,
  source_type public.evidence_type not null default 'OTHER',
  citation_text text not null,
  url text,
  publication_year integer,
  submitted_by uuid not null references public.profiles (id) on delete restrict,
  created_at timestamptz not null default now(),
  check (publication_year is null or publication_year between 1000 and 9999)
);

create table if not exists public.verification_votes (
  id uuid primary key default gen_random_uuid(),
  martyr_id uuid not null references public.martyrs (id) on delete cascade,
  reviewer_id uuid not null references public.profiles (id) on delete restrict,
  decision public.vote_decision not null,
  comment text not null check (length(trim(comment)) > 0),
  created_at timestamptz not null default now(),
  constraint verification_votes_one_vote_per_reviewer unique (martyr_id, reviewer_id)
);

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  martyr_id uuid not null references public.martyrs (id) on delete cascade,
  actor_id uuid references public.profiles (id) on delete set null,
  action text not null,
  detail text not null,
  created_at timestamptz not null default now()
);

create index if not exists martyrs_event_id_idx on public.martyrs (event_id);
create index if not exists martyrs_verification_status_idx on public.martyrs (verification_status);
create index if not exists martyrs_location_district_idx on public.martyrs (location_district);
create index if not exists evidence_sources_martyr_id_idx on public.evidence_sources (martyr_id);
create index if not exists verification_votes_martyr_id_idx on public.verification_votes (martyr_id);
create index if not exists audit_logs_martyr_created_idx on public.audit_logs (martyr_id, created_at desc);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create or replace function public.can_vote_on_martyr(target_martyr_id uuid, target_reviewer_id uuid)
returns boolean
language sql
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.martyrs m
    join public.profiles p on p.id = target_reviewer_id
    where m.id = target_martyr_id
      and m.submitted_by <> target_reviewer_id
      and p.is_reviewer
  );
$$;

revoke all on function public.can_vote_on_martyr(uuid, uuid) from public;
grant execute on function public.can_vote_on_martyr(uuid, uuid) to authenticated;

drop trigger if exists martyrs_set_updated_at on public.martyrs;
create trigger martyrs_set_updated_at
before update on public.martyrs
for each row execute function public.set_updated_at();

alter table public.events enable row level security;
alter table public.profiles enable row level security;
alter table public.martyrs enable row level security;
alter table public.evidence_sources enable row level security;
alter table public.verification_votes enable row level security;
alter table public.audit_logs enable row level security;

drop policy if exists "Events are publicly readable" on public.events;
create policy "Events are publicly readable"
on public.events for select
using (true);

drop policy if exists "Users can read their own profile" on public.profiles;
create policy "Users can read their own profile"
on public.profiles for select to authenticated
using (id = (select auth.uid()));

drop policy if exists "Users can create their own profile" on public.profiles;
create policy "Users can create their own profile"
on public.profiles for insert to authenticated
with check (id = (select auth.uid()) and not is_reviewer);

drop policy if exists "Users can update their own profile" on public.profiles;
create policy "Users can update their own profile"
on public.profiles for update to authenticated
using (id = (select auth.uid()) and not is_reviewer)
with check (id = (select auth.uid()) and not is_reviewer);

drop policy if exists "Public can read verified and in-review records" on public.martyrs;
create policy "Public can read verified and in-review records"
on public.martyrs for select
using (verification_status in ('VERIFIED', 'IN_REVIEW'));

drop policy if exists "Reviewers can read all records" on public.martyrs;
create policy "Reviewers can read all records"
on public.martyrs for select to authenticated
using (
  exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.is_reviewer
  )
);

drop policy if exists "Authenticated users can submit records" on public.martyrs;
create policy "Authenticated users can submit records"
on public.martyrs for insert to authenticated
with check (submitted_by = (select auth.uid()) and verification_status = 'PENDING');

drop policy if exists "Public can read sources for visible records" on public.evidence_sources;
create policy "Public can read sources for visible records"
on public.evidence_sources for select
using (
  exists (
    select 1 from public.martyrs m
    where m.id = martyr_id and m.verification_status in ('VERIFIED', 'IN_REVIEW')
  )
);

drop policy if exists "Authenticated users can add sources to their records" on public.evidence_sources;
create policy "Authenticated users can add sources to their records"
on public.evidence_sources for insert to authenticated
with check (
  submitted_by = (select auth.uid())
  and exists (
    select 1 from public.martyrs m
    where m.id = martyr_id and m.submitted_by = (select auth.uid())
  )
);

drop policy if exists "Reviewers can read their own votes" on public.verification_votes;
create policy "Reviewers can read their own votes"
on public.verification_votes for select to authenticated
using (reviewer_id = (select auth.uid()));

drop policy if exists "Authenticated reviewers can vote on others' records" on public.verification_votes;
create policy "Authenticated reviewers can vote on others' records"
on public.verification_votes for insert to authenticated
with check (
  reviewer_id = (select auth.uid())
  and public.can_vote_on_martyr(martyr_id, (select auth.uid()))
);

drop policy if exists "Public can read audit history for visible records" on public.audit_logs;
create policy "Public can read audit history for visible records"
on public.audit_logs for select
using (
  exists (
    select 1 from public.martyrs m
    where m.id = martyr_id and m.verification_status in ('VERIFIED', 'IN_REVIEW')
  )
);

drop policy if exists "Authenticated users can append their own audit entries" on public.audit_logs;
create policy "Authenticated users can append their own audit entries"
on public.audit_logs for insert to authenticated
with check (
  actor_id = (select auth.uid())
  and exists (
    select 1 from public.martyrs m
    where m.id = martyr_id and m.submitted_by = (select auth.uid())
  )
);
