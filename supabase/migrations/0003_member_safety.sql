-- Member safety action: block a member and immediately close any active mutual match.
create or replace function public.singles_block_member(target_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  actor uuid := auth.uid();
  ended_count integer := 0;
begin
  if actor is null then raise exception 'Authentication required'; end if;
  if target_user_id is null or target_user_id = actor then raise exception 'Invalid member'; end if;

  insert into public.singles_member_blocks(blocker_id,blocked_id)
  values(actor,target_user_id)
  on conflict(blocker_id,blocked_id) do nothing;

  update public.singles_matches
     set status='blocked', ended_at=now()
   where status='active'
     and ((user_a=least(actor,target_user_id) and user_b=greatest(actor,target_user_id)));

  get diagnostics ended_count = row_count;
  return jsonb_build_object('blocked',true,'ended_matches',ended_count);
end;
$$;

revoke all on function public.singles_block_member(uuid) from public, anon;
grant execute on function public.singles_block_member(uuid) to authenticated;
