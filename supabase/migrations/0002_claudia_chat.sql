-- Claudia Green dating-coach conversation storage.
-- Apply only after a dedicated 423.singles Supabase project is provisioned.
create table if not exists public.claudia_chat_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('user','assistant')),
  content text not null check (char_length(content) between 1 and 6000),
  language text not null default 'en' check (language in ('en','es')),
  created_at timestamptz not null default now()
);
create index if not exists claudia_chat_user_created_idx
  on public.claudia_chat_messages(user_id, created_at desc);
alter table public.claudia_chat_messages enable row level security;
drop policy if exists claudia_chat_read_self on public.claudia_chat_messages;
create policy claudia_chat_read_self on public.claudia_chat_messages
  for select to authenticated using (user_id = auth.uid());
drop policy if exists claudia_chat_insert_self on public.claudia_chat_messages;
create policy claudia_chat_insert_self on public.claudia_chat_messages
  for insert to authenticated with check (user_id = auth.uid());
drop policy if exists claudia_chat_delete_self on public.claudia_chat_messages;
create policy claudia_chat_delete_self on public.claudia_chat_messages
  for delete to authenticated using (user_id = auth.uid());
revoke all on public.claudia_chat_messages from anon;
grant select, insert, delete on public.claudia_chat_messages to authenticated;
