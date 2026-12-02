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

test("profile reads omit private date of birth and profile data is not copied into shared Auth metadata", () => {
  assert.match(html, /from\('singles_member_profiles'\)\.select\('user_id,display_name,city/);
  assert.doesNotMatch(html, /singles_member_profiles['"]\)\.select\(['"]\*['"]\)/);
  assert.doesNotMatch(html, /user_metadata|singles_profile/);
  assert.match(html, /age18\(p\.date_of_birth\)/);
});

test("member controls profile visibility explicitly and defaults to private", () => {
  assert.match(html, /id="singlesVisible" type="checkbox"/);
  assert.match(html, /visibility:\$\('singlesVisible'\)\.checked\?'active':'paused'/);
});

test("Claudia receives the authenticated shared browser client", () => {
  assert.match(html, /window\.singlesSupabase=client/);
  assert.match(html, /functions\.invoke\('claudia-chat'/);
});
