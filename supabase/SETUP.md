# 423.singles backend provisioning

This repository currently contains a front-end preview. The migration in `supabase/migrations/0001_core_schema.sql` is the first server-side foundation; it is not applied to a live project yet.

## Provisioning

1. Create or select a dedicated Supabase project for 423.singles.
2. Apply `supabase/migrations/0001_core_schema.sql` in the Supabase SQL editor or through the connected Supabase integration.
3. Confirm the migration completes without errors. It creates member/profile preference records, private interest decisions, mutual matches, match-gated messages, published events, RSVPs, safety reports, subscription status, compatibility scoring, and private member-photo storage policies.
4. Enable email confirmation in Supabase Auth. Configure a production email sender and redirect URLs for the 423.singles production domain.
5. Set minimum age to 18 in the product onboarding and retain the database check on date of birth. Do not treat a client-side age selector as verification.
6. Configure the private `member-photos` bucket. Only JPEG, PNG, and WebP up to 8 MB are allowed by the migration. Upload paths must be `<auth-user-uuid>/<filename>`.
7. Configure production site URL and allowed redirect URLs. Use separate development and production projects where practical.

## Client integration

Use the Supabase JavaScript client in the browser with only the project URL and public anon/publishable key. These are public identifiers, not secrets; row-level security is the security boundary. Never place a service-role key, database password, payment secret, or AI-provider key in `index.html`, a public config file, or Git.

The client must:
- Sign up / sign in through Supabase Auth and require verified email before enabling discovery.
- Save profiles and the 10-category questionnaire to `member_profiles`.
- Save discovery filters to `member_preferences`.
- Call `record_interest(target_user_id, 'yes'|'no')` for each accept/pass. Do not create a match from browser code.
- Treat a returned `mutual: true` as the only condition for offering the complimentary Matchmaker Connect. Call `consume_match_connect_credit(match_id)` to atomically consume it once; the credit cannot be restored by a later rematch.
- Read and write messages only for active matches. The database RLS policies enforce participant access.
- Call `calculate_compatibility(target_user_id)`; show a percentage only when `ready=true`. The score compares answers both members actually submitted and is not a prediction or guarantee.
- Read events only when published. Do not invent events in the UI.
- Read subscription status from `member_subscriptions`; only a verified payment webhook/service role may change it.

## Still required before public launch

- Add and test the Auth screens and client integration in the front end.
- Configure email delivery, abuse prevention, CAPTCHA/rate limits, account recovery, and account deletion.
- Add admin-only moderation workflows. Do not grant admin access based on a user-editable profile field.
- Add a trusted payment provider and server-side webhook verification before activating Plus/Premium.
- Connect Claudia Green to a live AI provider through a server-side function and secret. The current coach remains a scripted preview.
- Add member blocking/reporting UX, photo review, support procedures, legal review, privacy policy, terms, and community standards.
- Run SQL/RLS tests with two separate test accounts: no one-sided interest may read or message the other; only mutual YES creates an active match; either member's NO ends an active match; blocked users cannot discover or contact each other.
- Verify English and Spanish flows, mobile layouts, accessibility, backups, monitoring, and the actual production deployment.

## Launch safety

Do not apply this migration to an unrelated database. Do not paste service-role keys or provider secrets into chat or GitHub. Do not merge/deploy the front end as a real dating service until these steps have been completed and tested.
