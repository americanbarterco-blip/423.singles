# Claudia Green — 423.singles integration

This integration uses the existing Supabase project currently labeled **423.rent**, which also powers 423.news. Dating data is kept separate through dedicated `singles_`-prefixed tables, policies, storage bucket, and functions. It does not read or write newsroom or rental tables.

## Database and isolation

1. `0001_core_schema.sql` creates the 11 `singles_` dating tables, including profiles, preferences, blocks, interest decisions, matches, messages, events, RSVPs, safety reports, subscriptions, and private coach history dependencies.
2. `0002_claudia_chat.sql` creates `singles_claudia_chat_messages`, with RLS and direct browser inserts revoked.
3. `0003_member_safety.sql` adds the authenticated-only `singles_block_member` RPC. Blocking inserts a member block and immediately closes the active match. Anonymous execution is revoked.
4. The free-tier subscription trigger runs only when a `singles_member_profiles` row is created; it does not run for every account signup across the shared Auth project.
5. Member photos use a private `singles-member-photos` bucket and storage policies scoped to that bucket. Date of birth is not selectable through the browser Data API.\n6. `0004_member_video_media.sql` adds the private `singles-member-videos` bucket (MP4/WebM, 25 MB limit), owner-scoped uploads, active-profile reads, and the `video_path` profile field.\n7. `0005_preference_based_discovery.sql` adds the authenticated `singles_discover_members` RPC. It applies each member's age, gender, orientation, relationship-goal, and relationship-structure filters server-side, excludes blocked members, calculates a basic compatibility score, and returns calculated age without exposing date of birth.

The dating schema, chat history table, and member-blocking function are applied to the shared project. The original unprefixed schema was not applied. Existing 423.news and 423.rent records are not part of this product.

## Member experience currently wired

- Bilingual English/Spanish Supabase Auth: sign-up, sign-in, password reset, sign-out, and persisted sessions.
- Member profile onboarding, 18+ age validation, identity/orientation/relationship fields, and explicit visibility opt-in (private by default).
- Profile editor and ten-category questionnaire persistence.
- Private member-photo upload (JPG, PNG, WebP; 8 MB cap) and signed image URLs.\n- Optional private member profile-video upload (MP4/WebM; 25 MB cap) in a separate bucket; video playback and moderation workflows still need completion.
- Smartphone match flow: green YES and red PASS call `singles_record_interest`; demo profiles do not contact members.
- Mutual-match inbox and private message persistence, protected by participant RLS.
- Published member events and RSVP actions (interested / going / cancel).
- Member reporting and authenticated blocking; block closes the match and prevents new interest decisions.
- Claudia Green's floating coach panel calls the authenticated `claudia-chat` Edge Function and stores private per-member history.

## Claudia app-wide AI and provider setup

- The `claudia-chat` Edge Function is deployed and active (version 1).
- It uses `ANTHROPIC_API_KEY` server-side; the key is never exposed to the browser. A shared `window.askClaudia(message, { surface })` client API routes all app surfaces through this same authenticated service and conversation history.
- Confirm the existing shared project's encrypted Edge Function secret `ANTHROPIC_API_KEY` is configured. Secret presence has not been independently verified.
- Optional: `CLAUDIA_AI_MODEL` (defaults to `claude-sonnet-5-5`) and `CLAUDIA_AI_BASE_URL`.
- Supported app surfaces are `coach`, `discovery`, `profile`, `messaging`, `dates`, `events`, `app_help`, and `language`. The `language` surface explains dating slang and abbreviations without inferring intent. The floating Claudia panel exposes bilingual quick actions for matches, profile improvement, messages, date ideas, events, and app help; each action selects its matching surface while retaining the same authenticated member conversation. Surface-specific guidance is selected server-side from an allowlist; the browser cannot supply or override system prompts. Authenticated calls return a configuration error rather than fabricated replies if the provider secret is missing.
- Test two independent accounts for chat-history isolation, RLS, English/Spanish, sign-out, and account deletion.

## Separation and autonomy

- Do not use newsroom `claudia_memories`, workspace conversations, story leads, newsroom credentials, or rental tables for dating.
- Shared Supabase Auth means authentication identities are hosted in one project. Dating profiles, preferences, matches, messages, subscriptions, photos, event RSVPs, safety reports, and coach history remain isolated behind their own `singles_` tables and RLS. A separate Supabase project would be required for complete infrastructure-level identity isolation.
- Claudia can coach and draft. She does not send messages, contact members, book venues, or spend money.
- Voice remains a separate 423.singles LiveKit/token-service integration; no 423.news voice credentials or rooms are reused.

## Remaining launch gates

- Verify the Anthropic provider secret and complete authenticated Claudia end-to-end testing.
- Test email confirmation, password recovery, two-account RLS, account deletion, and moderation response workflows.
- Complete member video playback surfaces, transcoding/streaming, reporting, and moderation workflows; private video upload storage is in place.
- Improve the initial rule-based compatibility score with a validated weighting model and location-distance calculations; the current discovery RPC filters age, gender, orientation, relationship goal, and relationship structure but does not yet calculate geographic distance.
- Add message read receipts/realtime refresh, moderation tools, billing for Free/Plus/Premium, and dedicated 423.singles voice infrastructure.
- Populate events through a controlled admin workflow; the public app reads only published events.

## Current status

The backend isolation PR is merged. The member-auth, profile, matching, messaging, events, safety, and video-upload changes are in the separate draft PR `#6` and have not been merged to `main`. The private video bucket/profile column and authenticated preference-based discovery RPC are applied to the shared Supabase project. Production Cloudflare has not been redeployed. GitHub Actions run #60 passed on commit `3d42b01f69612a10a582ef158590b037b450c637`, including compilation of all inline JavaScript and the contract tests. This does not replace authenticated browser end-to-end testing. This is not yet a live, fully launched dating service.
\n\n## 423 Language & Signals Dictionary\n\nThe member interface includes a bilingual searchable dictionary of independently written dating terms, texting abbreviations, social slang, and relationship signals. Search and category filtering work without signing in. Each entry offers a private Claudia explanation using the shared authenticated `claudia-chat` service with the `language` surface. The dictionary is a plain-language guide, not a detector of someone's feelings or intentions. Its initial seed set is inspired by public social-language references such as Sprout Social's acronym glossary; definitions and Spanish explanations are original.
