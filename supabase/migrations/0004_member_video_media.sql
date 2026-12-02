-- Optional member profile video, isolated to the 423.singles private media bucket.
alter table public.singles_member_profiles add column if not exists video_path text;
grant select (video_path) on public.singles_member_profiles to authenticated;

insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('singles-member-videos','singles-member-videos',false,26214400,array['video/mp4','video/webm'])
on conflict (id) do update set public=false, file_size_limit=26214400,
  allowed_mime_types=array['video/mp4','video/webm'];

drop policy if exists singles_member_videos_read on storage.objects;
create policy singles_member_videos_read on storage.objects for select to authenticated
using (
  bucket_id='singles-member-videos'
  and (
    (storage.foldername(name))[1]=auth.uid()::text
    or exists (
      select 1 from public.singles_member_profiles p
      where p.user_id::text=(storage.foldername(name))[1] and p.visibility='active'
    )
  )
);
drop policy if exists singles_member_videos_insert on storage.objects;
create policy singles_member_videos_insert on storage.objects for insert to authenticated
with check (bucket_id='singles-member-videos' and (storage.foldername(name))[1]=auth.uid()::text);
drop policy if exists singles_member_videos_update on storage.objects;
create policy singles_member_videos_update on storage.objects for update to authenticated
using (bucket_id='singles-member-videos' and (storage.foldername(name))[1]=auth.uid()::text)
with check (bucket_id='singles-member-videos' and (storage.foldername(name))[1]=auth.uid()::text);
drop policy if exists singles_member_videos_delete on storage.objects;
create policy singles_member_videos_delete on storage.objects for delete to authenticated
using (bucket_id='singles-member-videos' and (storage.foldername(name))[1]=auth.uid()::text);
