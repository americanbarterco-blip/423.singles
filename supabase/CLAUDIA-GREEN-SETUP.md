# Claudia Green — 423.singles integration

This implementation adapts the **conversational and voice-agent foundations** documented in the supplied
423.news source ZIP. It does not copy newsroom research, publishing, scanner, traffic, admin, or site-management
tools. The 423.news project and its credentials/data remain separate and are not used by this integration.

## What this change adds

- Authenticated, member-scoped AI chat through the Supabase Edge Function `claudia-chat`.
- Persistent private conversation history in `public.claudia_chat_messages`, protected by RLS.
- English and Spanish response selection.
- Dating-coach policy for compatibility reflection, profile help, messaging, date ideas, follow-ups, and mediation.
- Explicit restrictions: Claudia drafts and advises; she does not send messages, contact people, book, or spend money.
- Browser UI calls the authenticated function when a Supabase client is supplied by the app.

## Required separate 423.singles setup

1. Provision a **dedicated** Supabase project for 423.singles. Do not point this at 423.rent or 423.news.
2. Apply migrations in order: `0001_core_schema.sql`, then `0002_claudia_chat.sql`.
3. Deploy `supabase/functions/claudia-chat` to that project.
4. Set the Edge Function secrets:
   - `OPENAI_API_KEY` — provider key, server-side secret only.
   - `CLAUDIA_AI_MODEL` — optional; defaults to `gpt-4.1-mini`.
   - `CLAUDIA_AI_BASE_URL` — optional OpenAI-compatible endpoint; defaults to OpenAI.
5. Complete and test the 423.singles sign-up/sign-in UI. The current static preview does **not** yet provide live Supabase Auth screens; this PR only connects the coach panel to a client once one exists.
6. Configure the authenticated Supabase client as `window.supabaseClient` and provide the project's URL and publishable key through the app's normal configuration. Never put the provider key or Supabase secret key in browser code.
7. Disclose that coaching messages are sent to the configured AI provider for inference, and obtain the required user consent before enabling chat.
8. Test sign-up/sign-in, private chat, history isolation across two test accounts, Spanish, sign-out, and account deletion before launch.

The Edge Function requires a valid signed-in user JWT. Anonymous visitors see a sign-in/configuration message, not an insecure public AI endpoint.

## Voice and autonomy roadmap

The supplied 423.news ZIP describes a separate LiveKit Cloud agent and a Cloudflare token Worker, with credentials stored as encrypted secrets. That pattern is the basis for a future **423.singles-specific** voice agent; it is not copied or pointed at the 423.news LiveKit room, Worker, or secrets.

Voice activation still requires a separate LiveKit project/agent, a 423.singles token service, provider configuration, microphone permission, and end-to-end tests. No newsroom tools or cross-project memory are included.

Claudia is not an unrestricted autonomous actor. Safe coaching and private conversation are automatic. Sending a message, booking a venue, spending money, changing account settings, or contacting another member always requires the member's explicit confirmation and an authorized integration. Production, billing, authentication, RLS, and infrastructure changes require owner approval.

## Current status

Code is staged for review only. The migration has not been applied, the Edge Function has not been deployed, and no AI or voice credentials have been configured. This branch does not change production.
