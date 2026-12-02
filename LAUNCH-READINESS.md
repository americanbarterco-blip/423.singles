# 423.singles — implementation and launch readiness

Last reviewed: 2026-12-02

## Product decisions to preserve

- Product name: **423.singles**.
- Approved interface: midnight-purple base, dark-pink signature accent, aqua-blue and pearl accents.
- Main discovery interaction: smartphone-style match display with a large member image, compact keypad, green accept and red pass controls.
- English and Spanish are supported from the start.
- Membership levels: Free, Plus, Premium.
- Claudia Green is the single app-wide AI companion, with scoped help for discovery, profiles, messaging, date ideas, events, app help, and language interpretation.
- Audience and preference controls must remain inclusive of men, women, couples, non-binary members, and LGBTQ+ members.
- Do not add fabricated member accounts. Keep at most the clearly labelled fictional profile needed for layout preview.

## Implemented foundation

### Front end
- Responsive 423.singles interface and approved phone-style discovery display.
- English/Spanish interface switching and bilingual member-facing content.
- Ten profile questionnaire categories and preference controls.
- Account access UI for sign-up, sign-in, password recovery, and sign-out.
- Member profile editing, private photo upload, and optional private video upload.
- Live discovery calls the authenticated `singles_discover_members` RPC and records accept/pass decisions through the server-side interest RPC.
- Mutual-match-gated private messaging UI and event RSVP UI.
- Member block/report actions.
- Claudia Green panel and bilingual Language & Signals dictionary (40+ terms).
- Live introductions can play member videos using five-minute signed URLs from the private video bucket; the UI still needs browser and authenticated-member verification.

### Supabase foundation

The existing shared Supabase project is used by 423.rent, 423.news, and 423.singles. Singles data is isolated in `singles_*` tables, RPCs, and private storage buckets. Do not modify unrelated Rent or News tables, policies, functions, or data.

The following Singles objects have been applied and verified in the shared project:
- Core member, preference, block, interest, match, message, event, RSVP, safety-report, subscription, and Claudia-history tables.
- Row-level security and restricted browser grants, including private date-of-birth handling.
- Server-side mutual-interest and member-block workflows.
- Private `singles-member-photos` and `singles-member-videos` buckets.
- Authenticated preference-based discovery RPC with age, gender, orientation, relationship-goal, relationship-structure, and block filtering.
- Video Storage read policy that permits an active member's introduction only when neither member has blocked the other; migration `0006_video_access_respects_blocks.sql` is recorded in Supabase migration history.
- Authenticated `claudia-chat` Edge Function deployment (version 1).

Repository migrations are canonical source files. Earlier Singles schema changes were applied directly through SQL and their filenames are not all reconciled in Supabase migration history. The new block-aware video-access migration is tracked as `20261202171901_singles_video_access_respects_blocks`.

## Not yet launch-ready

1. **Authentication verification:** complete real-user tests for email confirmation, password recovery, session expiry, age eligibility, and account deletion.
2. **Two-member end-to-end tests:** create two test accounts and verify profile visibility, preference filtering, accept/pass privacy, mutual matching, message authorization, blocking, reporting, and history isolation.
3. **Video:** verify private upload, signed playback, access denial for blocked/ineligible members, file limits, mobile playback, and cleanup when a member removes a video.
4. **Claudia:** confirm `ANTHROPIC_API_KEY` is configured in Supabase Edge Function secrets without exposing it in chat; deploy the latest app-wide surface guidance only after secret and authenticated behavior checks; test English and Spanish responses and two-account history isolation.
5. **Messaging operations:** add/verify delivery state, read receipts, reliable refresh/realtime behavior, notification preferences, and abuse controls.
6. **Membership billing:** confirm Plus/Premium prices and entitlements, integrate a payment provider, and verify subscription state server-side. Current tier presentation is not a working checkout.
7. **Events and moderation:** build authorized administration for publishing confirmed events, reviewing reports, member moderation, support, and appeals.
8. **Trust and legal:** review and publish Terms, Privacy Policy, Community Guidelines, safety guidance, retention/deletion rules, and the reporting process.
9. **Accessibility and QA:** test mobile/desktop, keyboard and screen-reader behavior, contrast, upload failures, Spanish layouts, and supported browsers.
10. **Release infrastructure:** resolve the Cloudflare Worker build/configuration failure, verify bindings and secrets, backups, monitoring, and production health.

## Current release controls

- Current consolidated development work is on the `423-singles-launch-readiness-current` branch and PR #9.
- PR #9 is open and not merged; it is for development validation only.
- CI run #89 passed on the current `main` branch, but no fresh workflow run has yet been recorded for the PR #9 head commit. The PR-specific video and block-aware storage tests therefore remain unverified by CI.
- A Cloudflare preview build has reported a failure and no deployment was created for that build.
- The deployed Claudia Edge Function is version 1; the newer app-wide surface and Language & Signals behavior in PR #9 has not yet been deployed.
- The `ANTHROPIC_API_KEY` secret has not been verified.
- No live authenticated end-to-end test has been completed with two real member accounts.
- Paid checkout is not enabled.
- Production must not be merged or deployed until launch blockers are cleared and the owner explicitly approves release.

## Release rule

Do not describe 423.singles as complete or publicly launch-ready until the items above are implemented, tested, and verified. Do not deploy production, charge members, contact members, or take actions on a member's behalf without explicit authorization.
