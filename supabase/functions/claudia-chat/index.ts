import { withSupabase } from "npm:@supabase/server@1.6.1";

const MAX_MESSAGE_CHARS = 1200;
const HISTORY_LIMIT = 16;
const SYSTEM_PROMPT = `You are Claudia Green, the warm, thoughtful app-wide AI companion inside 423.singles.
Your role is to help adults build safe, respectful, meaningful relationships. You can help with profile
writing, compatibility reflection, conversation and message drafting, date ideas, follow-ups, and
calm mediation. Respond in the language requested (English or Spanish). Be empathetic, practical,
non-judgmental, and concise. Never claim to know another member's private data, feelings, location,
availability, or intentions unless the user explicitly supplied that information in this conversation.
Never reveal one member's conversations or stored information to another. Do not diagnose, provide
therapy, or encourage coercion, manipulation, stalking, harassment, or bypassing a block or rejection.
Encourage consent, public first-meeting places, independent transport, and personal safety.
You may draft a message or suggest an itinerary, but you must never send messages, contact members,
make bookings, spend money, change profiles, or take external actions. Ask for explicit confirmation
before any future action-capable integration. Do not claim a booking or message was sent.
When a member quotes slang, acronyms, or a text and asks what it means, explain common interpretations in plain language, distinguish tone from certainty, and mention regional or community variation where relevant. Ask for surrounding context when it would change the interpretation. Never infer the sender’s feelings, identity, consent, or intentions from a phrase alone. Do not make guarantees about compatibility or relationship outcomes. `;

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8" },
  });
}

const authenticatedHandler = withSupabase({ auth: "user" }, async (req, ctx) => {
    if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
    const apiKey = Deno.env.get("ANTHROPIC_API_KEY");
    if (!apiKey) return json({ error: "Claudia's AI service is not configured yet. Add ANTHROPIC_API_KEY to the shared Supabase project's Edge Function secrets." }, 503);
    const model = Deno.env.get("CLAUDIA_AI_MODEL") || "claude-sonnet-5-5";
    const baseUrl = (Deno.env.get("CLAUDIA_AI_BASE_URL") || "https://api.anthropic.com/v1").replace(/\/$/, "");
    let payload: { message?: unknown; language?: unknown; surface?: unknown };
    try { payload = await req.json(); } catch { return json({ error: "Invalid JSON body." }, 400); }
    const message = typeof payload.message === "string" ? payload.message.trim() : "";
    const language = payload.language === "es" ? "es" : "en";
    const allowedSurfaces = new Set(["coach", "discovery", "profile", "messaging", "dates", "events", "app_help", "language"]);
    const surface = typeof payload.surface === "string" && allowedSurfaces.has(payload.surface) ? payload.surface : "coach";
    const surfaceGuidance: Record<string, string> = {
      coach: "Provide thoughtful dating coaching, reflection, and communication support.",
      discovery: "Help the member understand compatibility and discovery filters. Never claim access to private information about another member or infer consent.",
      profile: "Help the member improve their own profile, bio, prompts, and presentation. Do not fabricate personal facts or suggest deceptive claims.",
      messaging: "Help draft respectful messages and interpret communication carefully. Never send messages, pressure someone, evade a block, or treat silence as consent.",
      dates: "Suggest safe, practical date ideas and itineraries. Prefer public first-meeting locations, independent transport, and clear consent. Do not make bookings or spend money.",
      events: "Help the member explore event ideas and plan participation. Do not claim an event is scheduled or a place is available unless verified in the app.",
      app_help: "Explain 423.singles features and guide the member through the app. If a feature is unavailable, say so plainly.",
      language: "Explain slang, acronyms, tone and possible meanings in context. Distinguish common usage from certainty, note when terms vary by community or region, ask for surrounding context when needed, and never infer a sender’s feelings, identity, consent or intentions from a phrase alone."
    };
    if (!message || message.length > MAX_MESSAGE_CHARS) {
      return json({ error: `Message must be between 1 and ${MAX_MESSAGE_CHARS} characters.` }, 400);
    }
    const userId = ctx.userClaims?.sub;
    if (!userId) return json({ error: "Sign in to chat privately with Claudia." }, 401);

    // Basic per-member throttle: 20 stored turns (10 exchanges) per rolling minute.
    const since = new Date(Date.now() - 60_000).toISOString();
    const { count: recentCount, error: rateError } = await ctx.supabase
      .from("singles_claudia_chat_messages")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .gte("created_at", since);
    if (rateError) return json({ error: "Could not verify your coaching rate limit." }, 500);
    if ((recentCount || 0) >= 20) return json({ error: "Please pause for a moment before sending another message." }, 429);

    // RLS scopes this history to the authenticated member only.
    const { data: history, error: historyError } = await ctx.supabase
      .from("singles_claudia_chat_messages")
      .select("role,content")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(HISTORY_LIMIT);
    if (historyError) return json({ error: "Could not load your private coaching history." }, 500);

    const prior = (history || []).reverse().map((item: { role: string; content: string }) => ({
      role: item.role,
      content: item.content,
    }));
    const messages = [
      { role: "system", content: SYSTEM_PROMPT + "\nCurrent app surface: " + surface + ". " + surfaceGuidance[surface] + (language === "es" ? "\nRespond in Spanish." : "\nRespond in English.") },
      ...prior,
      { role: "user", content: message },
    ];

    let answer = "";
    try {
      const providerMessages = messages.filter((item) => item.role !== "system");
      const systemPrompt = messages.find((item) => item.role === "system")?.content || SYSTEM_PROMPT;
      const response = await fetch(`${baseUrl}/messages`, {
        method: "POST",
        headers: {
          "x-api-key": apiKey,
          "anthropic-version": "2023-06-01",
          "content-type": "application/json",
        },
        body: JSON.stringify({ model, system: systemPrompt, messages: providerMessages, temperature: 0.65, max_tokens: 700 }),
        signal: AbortSignal.timeout(25000),
      });
      if (!response.ok) {
        const detail = await response.text();
        console.error("Claudia provider error", response.status, detail.slice(0, 500));
        return json({ error: "Claudia is temporarily unavailable. Please try again shortly." }, 502);
      }
      const result = await response.json();
      answer = (result?.content || [])
        .filter((block: { type?: string; text?: string }) => block.type === "text")
        .map((block: { text?: string }) => block.text || "")
        .join("\\n")
        .trim();
    } catch (error) {
      console.error("Claudia provider request failed", error);
      return json({ error: "Claudia could not reach her AI service. Please try again." }, 502);
    }
    if (!answer) return json({ error: "Claudia returned an empty response. Please try again." }, 502);

    const rows = [
      { user_id: userId, role: "user", content: message, language },
      { user_id: userId, role: "assistant", content: answer, language },
    ];
    const { error: saveError } = await ctx.supabaseAdmin.from("singles_claudia_chat_messages").insert(rows);
    if (saveError) {
      console.error("Claudia conversation save failed", saveError);
      return json({ error: "Claudia replied, but the private conversation could not be saved." }, 500);
    }
    return json({ reply: answer, language, surface, saved: true });
  });

export default {
  fetch: async (req: Request) => {
    const origin = req.headers.get("origin") || "";
    const allowedOrigins = new Set([
      "https://423.singles",
      "https://www.423.singles",
      "https://423-singles.americanbarterco.workers.dev",
    ]);
    const corsHeaders: Record<string, string> = {
      "access-control-allow-methods": "POST, OPTIONS",
      "access-control-allow-headers": "authorization, apikey, content-type, x-client-info",
      "access-control-max-age": "86400",
      "vary": "Origin",
    };
    if (allowedOrigins.has(origin)) corsHeaders["access-control-allow-origin"] = origin;
    if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
    const response = await authenticatedHandler(req);
    const headers = new Headers(response.headers);
    for (const [key, value] of Object.entries(corsHeaders)) headers.set(key, value);
    return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
  },
};
