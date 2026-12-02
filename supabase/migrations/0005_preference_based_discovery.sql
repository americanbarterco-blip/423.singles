-- Server-side member discovery: enforce each viewer's preferences without exposing date of birth.
create or replace function public.singles_discover_members(max_results integer default 40)
returns table (
  user_id uuid,
  display_name text,
  city text,
  headline text,
  bio text,
  interests text[],
  photo_path text,
  relationship_goal text,
  age integer,
  compatibility_score integer
)
language plpgsql
security definer
set search_path = pg_catalog, public, auth
stable
as $$
declare
  actor uuid := auth.uid();
  result_limit integer := least(greatest(coalesce(max_results,40),1),100);
begin
  if actor is null then raise exception 'Authentication required'; end if;
  return query
  select
    p.user_id,
    p.display_name,
    p.city,
    p.headline,
    p.bio,
    p.interests,
    p.photo_path,
    p.relationship_goal,
    extract(year from age(current_date,p.date_of_birth))::integer as age,
    least(100,
      40
      + case when cardinality(coalesce(pref.relationship_goals,'{}'::text[]))=0 then 10
             when p.relationship_goal=any(pref.relationship_goals) then 25 else 0 end
      + case when cardinality(coalesce(pref.relationship_structures,'{}'::text[]))=0 then 10
             when p.relationship_structure=any(pref.relationship_structures) then 20 else 0 end
      + case when cardinality(coalesce(pref.preferred_genders,'{}'::text[]))=0 then 10
             when p.gender_identity=any(pref.preferred_genders) then 15 else 0 end
      + case when cardinality(coalesce(pref.preferred_orientations,'{}'::text[]))=0 then 10
             when p.orientation=any(pref.preferred_orientations) then 15 else 0 end
    )::integer as compatibility_score
  from public.singles_member_profiles p
  left join public.singles_member_preferences pref on pref.user_id=actor
  where p.user_id<>actor
    and p.visibility='active'
    and extract(year from age(current_date,p.date_of_birth))::integer
      between coalesce(pref.min_age,18) and coalesce(pref.max_age,99)
    and (cardinality(coalesce(pref.preferred_genders,'{}'::text[]))=0 or p.gender_identity=any(pref.preferred_genders))
    and (cardinality(coalesce(pref.preferred_orientations,'{}'::text[]))=0 or p.orientation=any(pref.preferred_orientations))
    and (cardinality(coalesce(pref.relationship_goals,'{}'::text[]))=0 or p.relationship_goal=any(pref.relationship_goals))
    and (cardinality(coalesce(pref.relationship_structures,'{}'::text[]))=0 or p.relationship_structure=any(pref.relationship_structures))
    and not exists (
      select 1 from public.singles_member_blocks b
      where (b.blocker_id=actor and b.blocked_id=p.user_id)
         or (b.blocker_id=p.user_id and b.blocked_id=actor)
    )
  order by compatibility_score desc, p.updated_at desc
  limit result_limit;
end;
$$;

revoke all on function public.singles_discover_members(integer) from public, anon;
grant execute on function public.singles_discover_members(integer) to authenticated;
