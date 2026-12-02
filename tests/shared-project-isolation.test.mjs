import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const core = readFileSync("supabase/migrations/0001_core_schema.sql", "utf8");
const chat = readFileSync("supabase/migrations/0002_claudia_chat.sql", "utf8");
const fn = readFileSync("supabase/functions/claudia-chat/index.ts", "utf8");

test("dating schema objects are isolated from news and rent names", () => {
  assert.match(core, /create table if not exists public\\.singles_member_profiles/i);
  assert.match(core, /create table if not exists public\\.singles_events/i);
  assert.doesNotMatch(core, /create table if not exists public\\.(?:member_profiles|events|messages)\\s*\\(/i);
});

test("new account trigger is scoped to singles profile creation", () => {
  assert.match(core, /after insert on public\\.singles_member_profiles/i);
  assert.doesNotMatch(core, /after insert on auth\\.users/i);
});

test("dating member tables have RLS, least-privilege grants, and private birth dates", () => {
  assert.match(core, /alter table public\\.singles_member_profiles enable row level security/i);
  assert.match(core, /revoke all on public\\.singles_member_profiles[\\s\\S]*?from anon/i);
  assert.match(core, /grant insert, update on public\\.singles_member_profiles to authenticated/i);
  assert.match(core, /grant select \\([\\s\\S]*?\\) on public\\.singles_member_profiles to authenticated/i);
  assert.doesNotMatch(core, /grant select \\([^)]*date_of_birth[^)]*\\) on public\\.singles_member_profiles/i);
});

test("Claudia history is isolated and browser inserts are revoked", () => {
  assert.match(chat, /public\\.singles_claudia_chat_messages/);
  assert.match(chat, /revoke all on public\\.singles_claudia_chat_messages from anon, authenticated/i);
  assert.match(chat, /grant select, delete on public\\.singles_claudia_chat_messages to authenticated/i);
  assert.match(fn, /from\\("singles_claudia_chat_messages"\\)/);
  assert.match(fn, /Deno\\.env\\.get\\("ANTHROPIC_API_KEY"\\)/);
});
