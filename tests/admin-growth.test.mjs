import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const fn = readFileSync("supabase/functions/singles-admin-growth/index.ts", "utf8");
const dashboard = readFileSync("marketing-dashboard.html", "utf8");

test("growth analytics endpoint requires verified server-controlled admin metadata", () => {
  assert.match(fn, /auth\.getUser\(token\)/);
  assert.match(fn, /app_metadata\?\.role !== "singles_admin"/);
  assert.doesNotMatch(fn, /\\.user_metadata/);
  assert.match(fn, /SUPABASE_SERVICE_ROLE_KEY/);
  assert.match(fn, /verify_jwt/i);
});

test("growth analytics returns aggregate counts without member-level fields", () => {
  assert.match(fn, /count\("singles_member_profiles"/);
  assert.match(fn, /count\("singles_matches"/);
  assert.match(fn, /count\("singles_member_subscriptions"/);
  assert.match(fn, /Aggregate counts only/);
  assert.doesNotMatch(fn, /\.select\(["'](?:email|display_name|bio|body|content)["']/);
});

test("marketing dashboard invokes the authenticated growth endpoint", () => {
  assert.match(dashboard, /singles-admin-growth/);
  assert.match(dashboard, /signInWithPassword/);
  assert.match(dashboard, /app_metadata\?\.role==='singles_admin'/);
  assert.match(dashboard, /data-admin-es/);
});
