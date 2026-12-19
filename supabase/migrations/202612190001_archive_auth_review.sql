-- Auth profiles, explicit roles, and moderated evidence/review actions.
-- Apply after schema.sql. Existing RLS remains enabled; policies below preserve
-- owner checks and add narrowly-scoped reviewer/public access.

do $$ begin
  create type public.user_role as enum ('member', 'reviewer', 'admin');
exception when duplicate_object then null;
end $$;

do $$ begin
  create type public.evidence_review_status as enum ('PENDING', 'APPROVED', 'REJECTED');
exception when duplicate_object then null;
end $$;

alter table public.profiles
  add column if not exists role public.user_role not null default 'member';

update public.profiles
set role = 'reviewer'
where is_reviewer and role = 'member';

-- The role is authoritative after migration; clear the legacy flag so that
-- changing a role back to member also removes reviewer access.
update public.profiles set is_reviewer = false where is_reviewer;

alter table public.evidence_sources
  add column if not exists review_status public.evidence_review_status not null default 'PENDING';

create or replace function public.is_archive_reviewer(target_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select target_user_id = (select auth.uid()) and exists (
    select 1
    from public.profiles p
    where p.id = target_user_id
      and p.role in ('reviewer', 'admin')
  );
$$;

revoke all on function public.is_archive_reviewer(uuid) from public;
grant execute on function public.is_archive_reviewer(uuid) to authenticated;

create or replace function public.create_archive_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''), split_part(new.email, '@', 1), 'Archive member')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_archive_profile on auth.users;
create trigger on_auth_user_created_archive_profile
after insert on auth.users
for each row execute function public.create_archive_profile();

drop policy if exists "Users can create their own profile" on public.profiles;
drop policy if exists "Users can create their own member profile" on public.profiles;
create policy "Users can create their own member profile"
on public.profiles for insert to authenticated
with check (id = (select auth.uid()) and not is_reviewer and role = 'member');

drop policy if exists "Users can update their own profile" on public.profiles;
drop policy if exists "Users can update their own member profile" on public.profiles;
create policy "Users can update their own member profile"
on public.profiles for update to authenticated
using (id = (select auth.uid()) and not is_reviewer and role = 'member')
with check (id = (select auth.uid()) and not is_reviewer and role = 'member');

drop policy if exists "Reviewers can read all records" on public.martyrs;
create policy "Reviewers can read all records"
on public.martyrs for select to authenticated
using (public.is_archive_reviewer((select auth.uid())));

drop policy if exists "Contributors can read their own records" on public.martyrs;
create policy "Contributors can read their own records"
on public.martyrs for select to authenticated
using (submitted_by = (select auth.uid()));

drop policy if exists "Public can read sources for visible records" on public.evidence_sources;
drop policy if exists "Public can read approved sources for visible records" on public.evidence_sources;
create policy "Public can read approved sources for visible records"
on public.evidence_sources for select
using (
  review_status = 'APPROVED'
  and exists (
    select 1 from public.martyrs m
    where m.id = martyr_id and m.verification_status in ('VERIFIED', 'IN_REVIEW')
  )
);

drop policy if exists "Reviewers can read evidence for review" on public.evidence_sources;
create policy "Reviewers can read evidence for review"
on public.evidence_sources for select to authenticated
using (public.is_archive_reviewer((select auth.uid())));

drop policy if exists "Contributors can read their own evidence" on public.evidence_sources;
create policy "Contributors can read their own evidence"
on public.evidence_sources for select to authenticated
using (submitted_by = (select auth.uid()));

drop policy if exists "Authenticated users can add sources to their records" on public.evidence_sources;
drop policy if exists "Authenticated users can cite visible records" on public.evidence_sources;
create policy "Authenticated users can cite visible records"
on public.evidence_sources for insert to authenticated
with check (
  submitted_by = (select auth.uid()) and review_status = 'PENDING'
  and exists (
    select 1 from public.martyrs m
    where m.id = martyr_id
      and (m.verification_status in ('VERIFIED', 'IN_REVIEW') or m.submitted_by = (select auth.uid()))
  )
);

create or replace function public.can_vote_on_martyr(target_martyr_id uuid, target_reviewer_id uuid)
returns boolean
language sql
security definer
set search_path = ''
as $$
  select target_reviewer_id = (select auth.uid()) and exists (
    select 1
    from public.martyrs m
    where m.id = target_martyr_id
      and m.submitted_by <> target_reviewer_id
      and public.is_archive_reviewer(target_reviewer_id)
  );
$$;

-- Votes must use the transactional review function, which also updates status.
drop policy if exists "Authenticated reviewers can vote on others' records" on public.verification_votes;

create or replace function public.review_martyr(
  target_martyr_id uuid,
  target_decision public.vote_decision,
  target_comment text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  reviewer uuid := auth.uid();
  corroboration_count integer;
  current_status public.verification_status;
begin
  if reviewer is null or not public.is_archive_reviewer(reviewer) then
    raise exception 'Reviewer access is required.';
  end if;
  if length(trim(coalesce(target_comment, ''))) = 0 then
    raise exception 'A review rationale is required.';
  end if;
  if not public.can_vote_on_martyr(target_martyr_id, reviewer) then
    raise exception 'Reviewing your own record is not allowed, or the record is unavailable.';
  end if;
  select verification_status into current_status
  from public.martyrs where id = target_martyr_id for update;
  if current_status is null or current_status not in ('PENDING', 'IN_REVIEW') then
    raise exception 'Only pending or in-review records can be voted on.';
  end if;
  if target_decision = 'CORROBORATE' and not exists (
    select 1 from public.evidence_sources
    where martyr_id = target_martyr_id and review_status = 'APPROVED'
  ) then
    raise exception 'Approve an independently reviewed citation before corroborating.';
  end if;

  insert into public.verification_votes (martyr_id, reviewer_id, decision, comment)
  values (target_martyr_id, reviewer, target_decision, trim(target_comment));

  if target_decision = 'FLAG' then
    update public.martyrs set verification_status = 'DISPUTED' where id = target_martyr_id;
  elsif target_decision = 'NEEDS_INFO' then
    update public.martyrs set verification_status = 'PENDING' where id = target_martyr_id;
  else
    select count(*) into corroboration_count
    from public.verification_votes
    where martyr_id = target_martyr_id and decision = 'CORROBORATE';

    update public.martyrs
    set verification_status = case when corroboration_count >= 2 then 'VERIFIED'::public.verification_status
                                   else 'IN_REVIEW'::public.verification_status end
    where id = target_martyr_id;
  end if;

  insert into public.audit_logs (martyr_id, actor_id, action, detail)
  values (target_martyr_id, reviewer, 'Review vote', trim(target_comment));
end;
$$;

create or replace function public.review_evidence(
  target_evidence_id uuid,
  target_approved boolean,
  target_comment text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  reviewer uuid := auth.uid();
begin
  if reviewer is null or not public.is_archive_reviewer(reviewer) then
    raise exception 'Reviewer access is required.';
  end if;
  if length(trim(coalesce(target_comment, ''))) = 0 then
    raise exception 'A review rationale is required.';
  end if;
  if exists (
    select 1 from public.evidence_sources
    where id = target_evidence_id and submitted_by = reviewer
  ) then
    raise exception 'Reviewing your own evidence is not allowed.';
  end if;
  update public.evidence_sources
  set review_status = case when target_approved then 'APPROVED'::public.evidence_review_status
                           else 'REJECTED'::public.evidence_review_status end
  where id = target_evidence_id and review_status = 'PENDING';
  if not found then
    raise exception 'Pending evidence source was not found.';
  end if;

  insert into public.audit_logs (martyr_id, actor_id, action, detail)
  select martyr_id, reviewer, case when target_approved then 'Evidence approved' else 'Evidence rejected' end, trim(target_comment)
  from public.evidence_sources
  where id = target_evidence_id;
end;
$$;

revoke all on function public.review_martyr(uuid, public.vote_decision, text) from public;
grant execute on function public.review_martyr(uuid, public.vote_decision, text) to authenticated;
revoke all on function public.review_evidence(uuid, boolean, text) from public;
grant execute on function public.review_evidence(uuid, boolean, text) to authenticated;

