# 423.singles — launch readiness

## What this branch currently provides

- The approved 423.singles visual direction: midnight purple, dark pink, aqua, and pearl accents.
- The compact smartphone keypad with the larger member-photo display and green accept / red pass controls.
- English and Spanish interface support.
- Ten profile questionnaire categories.
- One clearly marked fictional sample profile for layout review; no other seeded member profiles.
- No seeded/sample private conversations.
- Free, Plus, and Premium membership labels. Paid pricing and checkout are not enabled.
- No invented event schedule or event locations.
- No fabricated compatibility percentage.
- Local preview actions are identified as device-only and do not claim to notify another member.
- Claudia is identified as a scripted preview until a live AI provider is connected.

## Production blockers — do not describe these as live features

The current application is still a static front-end preview. Browser localStorage is not a member database and cannot synchronize members between devices.

Before a public dating-service launch, implement and test:

1. **Identity and access** — account registration, email/phone verification, secure sessions, account recovery, age eligibility checks, and account deletion.
2. **Member data** — server-side profiles, profile photos with private upload controls, visibility settings, consent, and moderation status.
3. **Matching** — server-side preference filtering and compatibility calculation from two real, consented member profiles.
4. **Mutual-interest workflow** — persist each member's private decision; reveal a match and unlock one complimentary Matchmaker Connect only after both members independently accept.
5. **Messaging** — authenticated, match-gated conversations; authorization on every read/write; blocking, reporting, and abuse controls.
6. **Claudia Green** — connect a real AI service through server-side secrets; keep private member data out of prompts unless necessary and consented; add rate limits and safety handling.
7. **Membership billing** — approve Plus/Premium pricing and benefits, connect a payment provider, and validate subscription status server-side. Never trust a browser-only plan selection.
8. **Events and operations** — publish only confirmed events; provide admin tools for member reports, moderation, event management, and support.
9. **Trust and compliance** — publish reviewed Terms, Privacy Policy, Community Guidelines, safety guidance, data-retention rules, and a clear process for reporting and deletion.
10. **Release verification** — test mobile and desktop, English and Spanish, accessibility, privacy/security, backups, monitoring, and the actual Cloudflare production URL.

## Recommended implementation approach

Keep the current approved front end while moving all member-sensitive behavior behind authenticated server APIs. A Cloudflare-native implementation can use Workers for the API, D1 for relational member/match/message records, R2 for controlled photo storage, and server-side secrets for email, AI, and payment providers. Confirm the existing Worker deployment configuration and production bindings before adding or changing deployment files.

## Release rule

Do not merge this preview branch into production or announce a public launch as complete until the production API, database, authentication, AI, payment, moderation, and legal/trust requirements above have been implemented and verified.

## Backend foundation added in this branch

A Supabase migration now defines the first database layer in `supabase/migrations/0001_core_schema.sql`:
- Member profiles and preferences, with an adult-only date-of-birth constraint and date-of-birth column kept private.
- Private interest decisions and a server-side `record_interest` RPC that creates an active match only after two YES decisions.
- Match-gated messaging with row-level security.
- A compatibility RPC that compares actual shared questionnaire answers and withholds a score until at least eight answers overlap.
- Member blocks, safety reports, published events, RSVPs, subscription status, and private member-photo storage policies.

Provisioning guide: `supabase/SETUP.md`.

**Important:** these are repository migrations, not a provisioned backend. They have not been applied to a Supabase project, and the front end is not yet connected to Supabase Auth or its database. Email delivery, AI, payments, moderation operations, and production verification remain outstanding.
