-- 423.singles isolated core schema objects for the shared 423.rent Supabase project
-- All dating objects use singles_ prefixes to avoid collisions with news and rental services in the shared Supabase project.
create extension if not exists pgcrypto;

create table if not exists public.singles_member_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 40),
  date_of_birth date not null,
  city text,
  area_code text not null default '423' check (area_code = '423'),
  gender_identity text,
  orientation text,
  relationship_goal text,
  relationship_structure text,
  headline text,
  bio text,
  languages text[] not null default array['en']::text[],
  interests text[] not null default '{}',
  category_answers jsonb not null default '{}'::jsonb,
  photo_path text,
  visibility text not null default 'paused' check (visibility in ('active','paused','deleted')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profile_adult_only check (date_of_birth <= (current_date - interval '18 years')::date),
  constraint category_answers_object check (jsonb_typeof(category_answers) = 'object')
);

create table if not exists public.singles_member_preferences (
  user_id uuid primary key references public.singles_member_profiles(user_id) on delete cascade,
  min_age integer not null default 18 check (min_age >= 18),
  max_age integer not null default 99 check (max_age >= min_age and max_age <= 110),
  preferred_genders text[] not null default '{}',
  preferred_orientations text[] not null default '{}',
  relationship_goals text[] not null default '{}',
  relationship_structures text[] not null default '{}',
  distance_miles integer not null default 50 check (distance_miles between 1 and 500),
  updated_at timestamptz not null default now()
);

create table if not exists public.singles_member_blocks (
  blocker_id uuid not null references auth.users(id) on delete cascade,
  blocked_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

create table if not exists public.singles_interest_decisions (
  from_user_id uuid not null references auth.users(id) on delete cascade,
  to_user_id uuid not null references auth.users(id) on delete cascade,
  decision text not null check (decision in ('yes','no')),
  decided_at timestamptz not null default now(),
  primary key (from_user_id, to_user_id),
  check (from_user_id <> to_user_id)
);

create table if not exists public.singles_matches (
  id uuid primary key default gen_random_uuid(),
  user_a uuid not null references auth.users(id) on delete cascade,
  user_b uuid not null references auth.users(id) on delete cascade,
  status text not null default 'active' check (status in ('active','ended','blocked')),
  connect_credit_granted boolean not null default true,
  created_at timestamptz not null default now(),
  ended_at timestamptz,
  check (user_a < user_b),
  unique(user_a,user_b)
);

create table if not exists public.singles_messages (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.singles_matches(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 4000),
  created_at timestamptz not null default now(),
  read_at timestamptz
);

create table if not exists public.singles_events (
  id uuid primary key default gen_random_uuid(),
  title_en text not null,
  title_es text not null,
  description_en text,
  description_es text,
  venue_name text,
  city text not null,
  starts_at timestamptz not null,
  ends_at timestamptz,
  published boolean not null default false,
  created_at timestamptz not null default now(),
  check (ends_at is null or ends_at > starts_at)
);

create table if not exists public.singles_event_rsvps (
  event_id uuid not null references public.singles_events(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'interested' check (status in ('interested','going','cancelled')),
  created_at timestamptz not null default now(),
  primary key(event_id,user_id)
);

create table if not exists public.singles_safety_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references auth.users(id) on delete cascade,
  reported_user_id uuid references auth.users(id) on delete set null,
  match_id uuid references public.singles_matches(id) on delete set null,
  reason text not null check (char_length(reason) between 3 and 100),
  details text check (details is null or char_length(details) <= 4000),
  status text not null default 'open' check (status in ('open','reviewing','resolved','dismissed')),
  created_at timestamptz not null default now()
);

create table if not exists public.singles_member_subscriptions (
  user_id uuid primary key references auth.users(id) on delete cascade,
  plan text not null default 'free' check (plan in ('free','plus','premium')),
  status text not null default 'inactive' check (status in ('inactive','trialing','active','past_due','cancelled')),
  provider_customer_id text,
  provider_subscription_id text unique,
  current_period_end timestamptz,
  updated_at timestamptz not null default now()
);

create index if not exists matches_user_a_idx on public.singles_matches(user_a,status);
create index if not exists matches_user_b_idx on public.singles_matches(user_b,status);
create index if not exists messages_match_created_idx on public.singles_messages(match_id,created_at);
create index if not exists profiles_visibility_idx on public.singles_member_profiles(visibility);
create index if not exists events_published_starts_idx on public.singles_events(published,starts_at);

-- updated_at trigger
create or replace function public.singles_set_updated_at()
returns trigger language plpgsql set search_path = pg_catalog, public as $
begin new.updated_at = now(); return new; end; $$;

drop trigger if exists member_profiles_updated_at on public.singles_member_profiles;
create trigger member_profiles_updated_at before update on public.singles_member_profiles
for each row execute function public.singles_set_updated_at();

drop trigger if exists member_preferences_updated_at on public.singles_member_preferences;
create trigger member_preferences_updated_at before update on public.singles_member_preferences
for each row execute function public.singles_set_updated_at();

-- Record a private YES/NO. A chat match is created only when both sides chose YES.
create or replace function public.singles_record_interest(target_user_id uuid, choice text)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  actor uuid := auth.uid();
  low_id uuid;
  high_id uuid;
  mutual boolean := false;
  match_row public.singles_matches;
begin
  if actor is null then raise exception 'Authentication required'; end if;
  if target_user_id is null or target_user_id = actor then raise exception 'Invalid member'; end if;
  if choice not in ('yes','no') then raise exception 'Invalid decision'; end if;
  if not exists(select 1 from public.singles_member_profiles p where p.user_id=actor and p.visibility='active')
     or not exists(select 1 from public.singles_member_profiles p where p.user_id=target_user_id and p.visibility='active') then
    raise exception 'Member unavailable';
  end if;
  if exists(select 1 from public.singles_member_blocks b where
      (b.blocker_id=actor and b.blocked_id=target_user_id) or
      (b.blocker_id=target_user_id and b.blocked_id=actor)) then
    raise exception 'Member unavailable';
  end if;

  insert into public.singles_interest_decisions(from_user_id,to_user_id,decision)
  values(actor,target_user_id,choice)
  on conflict(from_user_id,to_user_id) do update
    set decision=excluded.decision, decided_at=now();

  low_id := least(actor,target_user_id);
  high_id := greatest(actor,target_user_id);

  if choice='no' then
    update public.singles_matches set status='ended',ended_at=now()
      where user_a=low_id and user_b=high_id and status='active';
    return jsonb_build_object('mutual',false,'match_id',null,'status','passed');
  end if;

  mutual := exists(select 1 from public.singles_interest_decisions d
    where d.from_user_id=target_user_id and d.to_user_id=actor and d.decision='yes');

  if mutual then
    insert into public.singles_matches(user_a,user_b,status,connect_credit_granted)
    values(low_id,high_id,'active',true)
    on conflict(user_a,user_b) do update set status='active',ended_at=null
    returning * into match_row;
    return jsonb_build_object('mutual',true,'match_id',match_row.id,'status','connected','connect_credit_granted',match_row.connect_credit_granted);
  end if;

  return jsonb_build_object('mutual',false,'match_id',null,'status','waiting');
end;
$$;

revoke all on function public.singles_record_interest(uuid,text) from public;
grant execute on function public.singles_record_interest(uuid,text) to authenticated;

alter table public.singles_member_profiles enable row level security;
alter table public.singles_member_preferences enable row level security;
alter table public.singles_member_blocks enable row level security;
alter table public.singles_interest_decisions enable row level security;
alter table public.singles_matches enable row level security;
alter table public.singles_messages enable row level security;
alter table public.singles_events enable row level security;
alter table public.singles_event_rsvps enable row level security;
alter table public.singles_safety_reports enable row level security;
alter table public.singles_member_subscriptions enable row level security;

-- Keep the shared project's public API grants least-privilege for dating objects.
revoke all on public.singles_member_profiles, public.singles_member_preferences,
  public.singles_member_blocks, public.singles_interest_decisions, public.singles_matches,
  public.singles_messages, public.singles_events, public.singles_event_rsvps,
  public.singles_safety_reports, public.singles_member_subscriptions from anon;

grant insert, update on public.singles_member_profiles to authenticated;
revoke select on public.singles_member_profiles from authenticated, anon;
grant select (
  user_id, display_name, city, area_code, gender_identity, orientation,
  relationship_goal, relationship_structure, headline, bio, languages,
  interests, category_answers, photo_path, visibility, created_at, updated_at
) on public.singles_member_profiles to authenticated;
grant select, insert, update, delete on public.singles_member_preferences to authenticated;
grant select, insert, delete on public.singles_member_blocks to authenticated;
grant select, insert, update on public.singles_interest_decisions to authenticated;
grant select on public.singles_matches to authenticated;
grant select, insert on public.singles_messages to authenticated;
grant select on public.singles_events to authenticated;
grant select, insert, update, delete on public.singles_event_rsvps to authenticated;
grant select, insert on public.singles_safety_reports to authenticated;
grant select on public.singles_member_subscriptions to authenticated;

-- Members can edit only their own profile; browse active profiles, excluding blocked members.
drop policy if exists profiles_read_active on public.singles_member_profiles;
create policy profiles_read_active on public.singles_member_profiles for select to authenticated
using (
  (user_id=auth.uid() or visibility='active')
  and not exists(select 1 from public.singles_member_blocks b where
    (b.blocker_id=auth.uid() and b.blocked_id=user_id) or
    (b.blocker_id=user_id and b.blocked_id=auth.uid()))
);
drop policy if exists profiles_insert_self on public.singles_member_profiles;
create policy profiles_insert_self on public.singles_member_profiles for insert to authenticated
with check (user_id=auth.uid() and visibility in ('active','paused'));
drop policy if exists profiles_update_self on public.singles_member_profiles;
create policy profiles_update_self on public.singles_member_profiles for update to authenticated
using (user_id=auth.uid()) with check (user_id=auth.uid() and visibility in ('active','paused','deleted'));

drop policy if exists preferences_self on public.singles_member_preferences;
create policy preferences_self on public.singles_member_preferences for all to authenticated
using (user_id=auth.uid()) with check (user_id=auth.uid());

drop policy if exists blocks_read_involved on public.singles_member_blocks;
create policy blocks_read_involved on public.singles_member_blocks for select to authenticated
using (blocker_id=auth.uid() or blocked_id=auth.uid());
drop policy if exists blocks_insert_self on public.singles_member_blocks;
create policy blocks_insert_self on public.singles_member_blocks for insert to authenticated
with check (blocker_id=auth.uid());
drop policy if exists blocks_delete_self on public.singles_member_blocks;
create policy blocks_delete_self on public.singles_member_blocks for delete to authenticated
using (blocker_id=auth.uid());

-- Decisions are private to the person who made them.
drop policy if exists decisions_owner_only on public.singles_interest_decisions;
create policy decisions_owner_only on public.singles_interest_decisions for select to authenticated
using (from_user_id=auth.uid());
drop policy if exists decisions_insert_self on public.singles_interest_decisions;
create policy decisions_insert_self on public.singles_interest_decisions for insert to authenticated
with check (from_user_id=auth.uid());
drop policy if exists decisions_update_self on public.singles_interest_decisions;
create policy decisions_update_self on public.singles_interest_decisions for update to authenticated
using (from_user_id=auth.uid()) with check (from_user_id=auth.uid());

-- Only matched participants can see their match and its singles_messages.
drop policy if exists matches_participant_read on public.singles_matches;
create policy matches_participant_read on public.singles_matches for select to authenticated
using (auth.uid()=user_a or auth.uid()=user_b);

drop policy if exists messages_match_read on public.singles_messages;
create policy messages_match_read on public.singles_messages for select to authenticated
using (exists(select 1 from public.singles_matches m where m.id=match_id and m.status='active'
  and (m.user_a=auth.uid() or m.user_b=auth.uid())));
drop policy if exists messages_match_insert on public.singles_messages;
create policy messages_match_insert on public.singles_messages for insert to authenticated
with check (sender_id=auth.uid() and exists(select 1 from public.singles_matches m
  where m.id=match_id and m.status='active' and (m.user_a=auth.uid() or m.user_b=auth.uid())));

drop policy if exists events_public_read on public.singles_events;
create policy events_public_read on public.singles_events for select to authenticated using (published=true);
drop policy if exists event_rsvps_self on public.singles_event_rsvps;
create policy event_rsvps_self on public.singles_event_rsvps for all to authenticated
using (user_id=auth.uid()) with check (user_id=auth.uid() and exists(select 1 from public.singles_events e where e.id=event_id and e.published=true));

drop policy if exists reports_insert_self on public.singles_safety_reports;
create policy reports_insert_self on public.singles_safety_reports for insert to authenticated
with check (reporter_id=auth.uid());
drop policy if exists reports_read_self on public.singles_safety_reports;
create policy reports_read_self on public.singles_safety_reports for select to authenticated
using (reporter_id=auth.uid());

drop policy if exists subscription_read_self on public.singles_member_subscriptions;
create policy subscription_read_self on public.singles_member_subscriptions for select to authenticated
using (user_id=auth.uid());
-- No client insert/update policy for subscriptions: payment webhooks/admin service role only.

-- No direct client mutation policies for singles_matches; only singles_record_interest() creates them.


-- Keep date of birth private even though active profiles are discoverable.
revoke select (date_of_birth) on public.singles_member_profiles from anon, authenticated;

-- Private photo storage. Object paths must begin with the authenticated user's UUID.
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('singles-member-photos','singles-member-photos',false,8388608,array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public=false, file_size_limit=8388608,
  allowed_mime_types=array['image/jpeg','image/png','image/webp'];

drop policy if exists singles_member_photos_read on storage.objects;
create policy singles_member_photos_read on storage.objects for select to authenticated
using (
  bucket_id='singles-member-photos'
  and (
    (storage.foldername(name))[1]=auth.uid()::text
    or exists (
      select 1 from public.singles_member_profiles p
      where p.user_id::text=(storage.foldername(name))[1] and p.visibility='active'
    )
  )
);
drop policy if exists singles_member_photos_insert on storage.objects;
create policy singles_member_photos_insert on storage.objects for insert to authenticated
with check (bucket_id='singles-member-photos' and (storage.foldername(name))[1]=auth.uid()::text);
drop policy if exists singles_member_photos_update on storage.objects;
create policy singles_member_photos_update on storage.objects for update to authenticated
using (bucket_id='singles-member-photos' and (storage.foldername(name))[1]=auth.uid()::text)
with check (bucket_id='singles-member-photos' and (storage.foldername(name))[1]=auth.uid()::text);
drop policy if exists singles_member_photos_delete on storage.objects;
create policy singles_member_photos_delete on storage.objects for delete to authenticated
using (bucket_id='singles-member-photos' and (storage.foldername(name))[1]=auth.uid()::text);


-- Compute a score only from actual answers submitted by both authenticated members.
-- The function returns no percentage until at least 8 question answers overlap.
create or replace function public.singles_calculate_compatibility(target_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  actor uuid := auth.uid();
  mine jsonb;
  theirs jsonb;
  answer_key text;
  compared integer := 0;
  aligned integer := 0;
begin
  if actor is null then raise exception 'Authentication required'; end if;
  if target_user_id is null or target_user_id=actor then raise exception 'Invalid member'; end if;
  if exists(select 1 from public.singles_member_blocks b where
    (b.blocker_id=actor and b.blocked_id=target_user_id) or
    (b.blocker_id=target_user_id and b.blocked_id=actor)) then
    raise exception 'Member unavailable';
  end if;

  select category_answers->'answers' into mine from public.singles_member_profiles
    where user_id=actor and visibility='active';
  select category_answers->'answers' into theirs from public.singles_member_profiles
    where user_id=target_user_id and visibility='active';
  if mine is null or theirs is null then
    return jsonb_build_object('ready',false,'score',null,'answered_together',0);
  end if;

  for answer_key in select jsonb_object_keys(mine)
  loop
    if mine->>answer_key in ('yes','no') and theirs->>answer_key in ('yes','no') then
      compared := compared + 1;
      if mine->>answer_key = theirs->>answer_key then aligned := aligned + 1; end if;
    end if;
  end loop;

  if compared < 8 then
    return jsonb_build_object('ready',false,'score',null,'answered_together',compared);
  end if;

  return jsonb_build_object('ready',true,'score',round((aligned::numeric/compared::numeric)*100),
    'answered_together',compared,'aligned_answers',aligned);
end;
$$;

revoke all on function public.singles_calculate_compatibility(uuid) from public;
grant execute on function public.singles_calculate_compatibility(uuid) to authenticated;


-- Create a free subscription only when a singles member profile is created.
create or replace function public.singles_create_free_subscription_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  insert into public.singles_member_subscriptions(user_id,plan,status)
  values(new.user_id,'free','active')
  on conflict(user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_singles_profile_created_subscription on public.singles_member_profiles;
create trigger on_singles_profile_created_subscription
after insert on public.singles_member_profiles
for each row execute function public.singles_create_free_subscription_for_new_user();

-- The complimentary Matchmaker Connect is a one-time credit per matched pair.
-- Call only after mutual YES; it can be consumed once and is never reset by a later rematch.
create or replace function public.singles_consume_match_connect_credit(target_match_id uuid)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  actor uuid := auth.uid();
  changed integer;
begin
  if actor is null then raise exception 'Authentication required'; end if;
  update public.singles_matches
    set connect_credit_granted=false
    where id=target_match_id
      and status='active'
      and connect_credit_granted=true
      and (user_a=actor or user_b=actor);
  get diagnostics changed = row_count;
  return changed=1;
end;
$$;

revoke all on function public.singles_consume_match_connect_credit(uuid) from public;
grant execute on function public.singles_consume_match_connect_credit(uuid) to authenticated;
revoke all on function public.singles_record_interest(uuid,text) from public, anon;
revoke all on function public.singles_calculate_compatibility(uuid) from public, anon;
revoke all on function public.singles_consume_match_connect_credit(uuid) from public, anon;
revoke all on function public.singles_create_free_subscription_for_new_user() from public, anon, authenticated;
grant execute on function public.singles_record_interest(uuid,text) to authenticated;
grant execute on function public.singles_calculate_compatibility(uuid) to authenticated;
grant execute on function public.singles_consume_match_connect_credit(uuid) to authenticated;
revoke all on function public.singles_set_updated_at() from public, anon, authenticated;
