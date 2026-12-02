# Claudia Green — 423.singles integration

This integration uses the existing Supabase project currently labeled **423.rent**, which also powers 423.news. Dating data is kept separate through dedicated `singles_`-prefixed tables, policies, storage bucket, and functions. It does not read or write newsroom or rental tables.

## Database

The migrations are adapted for a shared project:

1. `0001_core_schema.sql` creates `singles_member_profiles`, `singles_member_preferences`, `singles_matches`, `singles_messages`, `singles_events`, and related tables. All dating functions are prefixed `singles_`.
2. `0002_claudia_chat.sql` creates `singles_claudia_chat_messages`, with RLS and direct browser inserts revoked.
3. The free-tier subscription trigger runs only when a `singles_member_profiles` row is created. It does not run for every account signup across the shared Auth project.
4. Member photos use a private `singles-member-photos` bucket and storage policies scoped to that bucket.

The database migration has been applied to the shared project. The original unprefixed schema was not applied. RLS and table grants were tightened after deployment.

## Claudia chat

- Authenticated, member-scoped AI chat through the Edge Function `claudia-chat`.
- Persistent private conversation history in `public.singles_claudia_chat_messages`.
- English and Spanish response selection.
- Dating-coach support for compatibility reflection, profile help, messaging, date ideas, follow-ups, and mediation.
- The function reads history for the signed-in member only; the server-side service client inserts messages.
- Direct browser INSERT access to chat history is revoked.

## Activation still required

1. Confirm the existing shared project's encrypted Edge Function secret `ANTHROPIC_API_KEY` is configured. The dating coach uses the same Anthropic provider credential as the newsroom Claudia service; it is never exposed to the browser.
2. Optional: `CLAUDIA_AI_MODEL` (defaults to `claude-sonnet-5-5`) and `CLAUDIA_AI_BASE_URL`.
3. The `claudia-chat` Edge Function is deployed and active (version 1). If `ANTHROPIC_API_KEY` is missing, authenticated calls return a configuration error rather than a fake reply.
4. Complete the 423.singles browser Supabase client and sign-up/sign-in UI. The current static preview does not yet initialize Auth.
5. Test two independent accounts for chat-history isolation, RLS, English/Spanish, sign-out, and account deletion.

## Separation and autonomy

- Do not use newsroom `claudia_memories`, workspace conversations, story leads, newsroom credentials, or rental tables for dating.
- The shared Supabase Auth service means authentication identities are hosted in one project, but dating profile, preferences, matches, messages, subscriptions, and coach history are isolated behind their own tables and RLS. A separate Supabase project would be required for complete infrastructure-level identity isolation.
- Claudia can coach and draft. She does not send messages, contact members, book venues, or spend money.
- Voice remains a separate 423.singles LiveKit/token-service integration; no 423.news voice credentials or rooms are reused.

## Current status

The dating schema and private chat-history table are present in the shared Supabase project. The `claudia-chat` Edge Function is deployed and active, and uses the existing project's `ANTHROPIC_API_KEY`; secret presence has not been independently verified. Browser authentication is not yet implemented, so the website cannot yet call the function as a signed-in member. This is not yet a live, fully functional dating service.
