-- Keep private member-video reads consistent with profile discovery and member blocks.
drop policy if exists singles_member_videos_read on storage.objects;

create policy singles_member_videos_read
on storage.objects
for select
to authenticated
using (
  bucket_id = 'singles-member-videos'
  and (
    (storage.foldername(name))[1] = auth.uid()::text
    or exists (
      select 1
      from public.singles_member_profiles p
      where p.user_id::text = (storage.foldername(objects.name))[1]
        and p.visibility = 'active'
        and not exists (
          select 1
          from public.singles_member_blocks b
          where (b.blocker_id = auth.uid() and b.blocked_id = p.user_id)
             or (b.blocker_id = p.user_id and b.blocked_id = auth.uid())
        )
    )
  )
);

comment on policy singles_member_videos_read on storage.objects is
'Members can read their own videos and active member videos only when neither member has blocked the other.';
