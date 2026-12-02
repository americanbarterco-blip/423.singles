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
  assert.match(html, /create account/i);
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

test("phone answer and decline controls call the authenticated matching RPC", () => {
  assert.match(html, /singles_record_interest/);
  assert.match(html, /target_user_id:m\.user_id,choice:'yes'/);
  assert.match(html, /target_user_id:m\.user_id,choice:'no'/);
  assert.match(html, /createSignedUrl\(p\.photo_path,1800\)/);
});

test("member photos upload only to the private Singles image bucket", () => {
  assert.ok(html.includes('id="memberPhoto" type="file" accept="image/jpeg,image/png,image/webp"'));
  assert.ok(html.includes('photoFile.size>8*1024*1024'));
  assert.ok(html.includes('auth.user.id+"/"+crypto.randomUUID()'));
  assert.ok(html.includes('singles-member-photos'));
});

test("private messaging loads only active mutual matches and persists member messages", () => {
  assert.match(html, /from\("singles_matches"\)/);
  assert.match(html, /\.eq\("status","active"\)/);
  assert.match(html, /from\("singles_messages"\)/);
  assert.match(html, /match_id:active\.matchId,sender_id:auth\.user\.id,body:v/);
  assert.match(html, /window\.loadSinglesPrivateChats=loadSinglesPrivateChats/);
});

test("published member events load from Singles and RSVP changes persist per member", () => {
  assert.match(html, /from\('singles_events'\)/);
  assert.match(html, /from\('singles_event_rsvps'\)/);
  assert.match(html, /onConflict:'event_id,user_id'/);
  assert.match(html, /data-event-cancel/);
  assert.match(html, /title_en,title_es,description_en,description_es/);
});

test("member reporting and blocking are authenticated Singles-only safety actions", () => {
  assert.match(html, /from\('singles_safety_reports'\)\.insert/);
  assert.match(html, /rpc\('singles_block_member'/);
  assert.doesNotMatch(html, /from\(['"]singles_member_blocks['"]\)\.insert/); // blocking is RPC-only
});

test("member block RPC is isolated and cannot be executed anonymously", () => {
  const safetySql = readFileSync("supabase/migrations/0003_member_safety.sql", "utf8");
  assert.match(safetySql, /create or replace function public\.singles_block_member/);
  assert.match(safetySql, /update public\.singles_matches/);
  assert.match(safetySql, /revoke all on function public\.singles_block_member\(uuid\) from public, anon/i);
  assert.match(safetySql, /grant execute on function public\.singles_block_member\(uuid\) to authenticated/i);
});

test("member videos use a separate private Singles bucket with authenticated upload", () => {
  assert.ok(html.includes('id="memberVideo" type="file" accept="video/mp4,video/webm"'));
  assert.ok(html.includes('videoFile.size>25*1024*1024'));
  assert.ok(html.includes('storage.from("singles-member-videos").upload'));
  assert.match(html, /video_path/);
  const videoSql = readFileSync("supabase/migrations/0004_member_video_media.sql", "utf8");
  assert.match(videoSql, /singles-member-videos/);
  assert.match(videoSql, /26214400/);
  assert.match(videoSql, /bucket_id='singles-member-videos'/);
});

test("discovery filters save to the member's private preferences row", () => {
  assert.match(html, /from\("singles_member_preferences"\)\.upsert/);
  assert.match(html, /prefMinAge/);
  assert.match(html, /prefMaxAge/);
  assert.match(html, /prefGenders/);
  assert.match(html, /prefOrientations/);
  assert.match(html, /prefGoals/);
  assert.match(html, /prefStructures/);
});

test("live introductions use the authenticated server-side preference discovery RPC", () => {
  assert.match(html, /rpc\('singles_discover_members',\{max_results:40\}\)/);
  assert.match(html, /refreshSinglesIntroductions/);
  const discoverySql = readFileSync("supabase/migrations/0005_preference_based_discovery.sql", "utf8");
  assert.match(discoverySql, /extract\(year from age\(current_date,p\.date_of_birth\)\)/);
  assert.match(discoverySql, /singles_member_blocks/);
  assert.match(discoverySql, /revoke all on function public\.singles_discover_members\(integer\) from public, anon/i);
  assert.match(discoverySql, /grant execute on function public\.singles_discover_members\(integer\) to authenticated/i);
});


test("Claudia is exposed as one authenticated app-wide AI service with scoped surfaces", () => {
  assert.match(html, /window\.askClaudia=async function/);
  for (const surface of ["coach", "discovery", "profile", "messaging", "dates", "events", "app_help"]) {
    assert.ok(html.includes("'" + surface + "'"));
  }
  assert.match(html, /window\.askClaudia\(message,\{surface:activeSurface\}\)/);
  const edge = readFileSync("supabase/functions/claudia-chat/index.ts", "utf8");
  assert.match(edge, /allowedSurfaces/);
  assert.match(edge, /surfaceGuidance/);
  assert.match(edge, /Current app surface:/);
  assert.match(edge, /return json\(\{ reply: answer, language, surface, saved: true \}\)/);
  assert.match(edge, /must never send messages, contact members,/);
  assert.match(edge, /make bookings, spend money/);
});

test("Claudia app-wide quick actions select scoped assistance and bilingual prompts", () => {
  assert.match(html, /data-claudia-surface="discovery"/);
  assert.match(html, /data-claudia-surface="profile"/);
  assert.match(html, /data-claudia-surface="messaging"/);
  assert.match(html, /data-claudia-surface="dates"/);
  assert.match(html, /data-claudia-surface="events"/);
  assert.match(html, /data-claudia-surface="app_help"/);
  assert.match(html, /let activeSurface='coach'/);
  assert.match(html, /window\.askClaudia\(message,\{surface:activeSurface\}\)/);
  assert.match(html, /data-prompt-es=/);
});


test("423 Language and Signals dictionary is bilingual, searchable, categorized, and Claudia-connected", () => {
  const edge = readFileSync("supabase/functions/claudia-chat/index.ts", "utf8");
  assert.match(html, /id="language-signals"/);
  assert.match(html, /id="signalsSearch"/);
  assert.match(html, /id="signalsCategory"/);
  for (const term of ["Rizz", "Situationship", "Ghosting", "Breadcrumbing", "DTR", "ENM", "FOMO", "IYKYK", "Green flag", "Love bombing"]) assert.ok(html.includes(term));
  assert.match(html, /data-explain/);
  assert.match(html, /window\.askClaudia\(prompt,\{surface:'language'\}\)/);
  assert.match(html, /'language'\]\)/);
  assert.match(edge, /"language"/);
  assert.match(edge, /language: "Explain slang, acronyms, tone and possible meanings in context/);
  assert.match(html, /no phrase tells us what another person feels/i);
});


test("private member videos are signed for eligible active introductions and played only on member action", () => {
  assert.match(html, /id="dialMemberVideoPlay"/);
  assert.match(html, /from\('singles_member_profiles'\)\.select\('user_id,video_path'\)\.in\('user_id',profileIds\)/);
  assert.match(html, /from\('singles-member-videos'\)\.createSignedUrl\(videoPath,1800\)/);
  assert.match(html, /video_url:videoUrl/);
  assert.match(html, /video\.controls=true/);
  assert.match(html, /video\.playsInline=true/);
  assert.match(html, /video\.play\(\)\.catch/);
  assert.match(html, /videoButton\.hidden=!m\.video_url/);
});


test("Claudia explains slang across app surfaces without inferring private intent", () => {
  const edge = readFileSync("supabase/functions/claudia-chat/index.ts", "utf8");
  assert.match(edge, /When a member quotes slang, acronyms, or a text and asks what it means/);
  assert.match(edge, /Never infer the sender’s feelings, identity, consent, or intentions from a phrase alone/);
});


test("private member video storage policy honors member blocks in both directions", () => {
  const migration = readFileSync("supabase/migrations/0006_video_access_respects_blocks.sql", "utf8");
  assert.match(migration, /drop policy if exists singles_member_videos_read/i);
  assert.match(migration, /bucket_id = 'singles-member-videos'/);
  assert.match(migration, /p\.visibility = 'active'/);
  assert.match(migration, /b\.blocker_id = auth\.uid\(\) and b\.blocked_id = p\.user_id/);
  assert.match(migration, /b\.blocker_id = p\.user_id and b\.blocked_id = auth\.uid\(\)/);
  assert.match(migration, /not exists/i);
});
