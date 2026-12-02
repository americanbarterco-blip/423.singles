import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const fn = readFileSync("supabase/functions/claudia-chat/index.ts", "utf8");
const migration = readFileSync("supabase/migrations/0002_claudia_chat.sql", "utf8");
const html = readFileSync("index.html", "utf8");

test("Claudia endpoint requires an authenticated Supabase user", () => {
  assert.match(fn, /withSupabase\(\{\s*auth:\s*"user"\s*\}/);
  assert.match(fn, /ctx\.userClaims\?\.sub/);
});

test("conversation reads and rate limits are scoped to the authenticated member", () => {
  assert.match(fn, /\.eq\("user_id",\s*userId\)/);
  assert.match(fn, /HISTORY_LIMIT\s*=\s*16/);
  assert.match(fn, /recentCount\s*\|\|\s*0\)\s*>=\s*20/);
});

test("provider credentials stay server-side and outbound actions are prohibited", () => {
  assert.match(fn, /Deno\.env\.get\("OPENAI_API_KEY"\)/);
  assert.match(fn, /must never send messages, contact members, make bookings, spend money/i);
  assert.doesNotMatch(html, /OPENAI_API_KEY|SUPABASE_SECRET_KEY|service_role/i);
});

test("chat history is private and cannot be forged by browser clients", () => {
  assert.match(migration, /enable row level security/i);
  assert.match(migration, /using \(user_id = auth\.uid\(\)\)/i);
  assert.match(migration, /revoke all on public\.claudia_chat_messages from anon/i);
  assert.match(migration, /grant select, delete on public\.claudia_chat_messages to authenticated/i);
  assert.match(migration, /for insert[\s\S]*?to authenticated[\s\S]*?with check/i) === false;
  assert.doesNotMatch(migration, /create policy[\s\S]*?for insert[\s\S]*?claudia_chat_messages/i);
});
