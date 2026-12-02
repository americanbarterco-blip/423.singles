import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync("index.html", "utf8");

test("member authentication uses only the public Supabase client key", () => {
  assert.match(html, /supabase-js@2\.49\.8\/dist\/umd\/supabase\.min\.js/);
  assert.match(html, /sb_publishable_[A-Za-z0-9_-]+/);
  assert.doesNotMatch(html, /service_role|sb_secret_/i);
  assert.match(html, /window\.supabaseClient=client/);
});

test("authentication supports bilingual sign-up, sign-in, password reset, and sign-out", () => {
  assert.match(html, /auth\.signUp/);
  assert.match(html, /auth\.signInWithPassword/);
  assert.match(html, /auth\.resetPasswordForEmail/);
  assert.match(html, /auth\.signOut/);
  assert.match(html, /create account/);
  assert.match(html, /Crear cuenta/);
  assert.match(html, /Iniciar sesión/);
});

test("profile reads never request private date of birth", () => {
  assert.match(html, /from\('singles_member_profiles'\)\.select\('user_id,display_name,city/);
  assert.doesNotMatch(html, /singles_member_profiles['"]\)\.select\(['"]\*['"]\)/);
  assert.match(html, /date_of_birth:p\.date_of_birth/);
  assert.match(html, /age18\(p\.date_of_birth\)/);
});

test("Claudia receives the authenticated shared browser client", () => {
  assert.match(html, /window\.singlesSupabase=client/);
  assert.match(html, /functions\.invoke\('claudia-chat'/);
});
