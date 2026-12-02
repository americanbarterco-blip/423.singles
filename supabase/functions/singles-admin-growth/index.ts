import { createClient } from "npm:@supabase/supabase-js@2.49.8";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};

function respond(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return respond(405, { error: "Method not allowed" });

  const authHeader = req.headers.get("Authorization") ?? "";
  const token = authHeader.replace(/^Bearer\s+/i, "");
  if (!token || token === authHeader) return respond(401, { error: "Sign in required" });

  const url = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !anonKey || !serviceKey) {
    console.error("Missing required Supabase function environment");
    return respond(500, { error: "Analytics service is not configured" });
  }

  const authClient = createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: authData, error: authError } = await authClient.auth.getUser(token);
  if (authError || !authData.user) return respond(401, { error: "Invalid or expired session" });

  // app_metadata is server-controlled; never authorize using user_metadata.
  if (authData.user.app_metadata?.role !== "singles_admin") {
    return respond(403, { error: "423.singles administrator access is required" });
  }

  const admin = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  async function count(table: string, configure?: (query: any) => any): Promise<number> {
    let query = admin.from(table).select("*", { count: "exact", head: true });
    if (configure) query = configure(query);
    const { count: total, error } = await query;
    if (error) throw error;
    return total ?? 0;
  }

  try {
    const now = new Date();
    const sevenDaysAgo = new Date(now.getTime() - 7 * 86400000).toISOString();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 86400000).toISOString();

    const [
      totalMembers,
      activeProfiles,
      newMembers7d,
      newMembers30d,
      activeMatches,
      totalMessages,
      openReports,
      publishedEvents,
      plusSubscribers,
      premiumSubscribers,
      activeSubscriptions,
    ] = await Promise.all([
      count("singles_member_profiles", q => q.neq("visibility", "deleted")),
      count("singles_member_profiles", q => q.eq("visibility", "active")),
      count("singles_member_profiles", q => q.gte("created_at", sevenDaysAgo)),
      count("singles_member_profiles", q => q.gte("created_at", thirtyDaysAgo)),
      count("singles_matches", q => q.eq("status", "active")),
      count("singles_messages"),
      count("singles_safety_reports", q => q.in("status", ["open", "reviewing"])),
      count("singles_events", q => q.eq("published", true)),
      count("singles_member_subscriptions", q => q.eq("plan", "plus").eq("status", "active")),
      count("singles_member_subscriptions", q => q.eq("plan", "premium").eq("status", "active")),
      count("singles_member_subscriptions", q => q.eq("status", "active")),
    ]);

    return respond(200, {
      generated_at: now.toISOString(),
      source: "423.singles production data",
      privacy: "Aggregate counts only; no member-level records are returned.",
      metrics: {
        total_members: totalMembers,
        active_profiles: activeProfiles,
        new_members_7d: newMembers7d,
        new_members_30d: newMembers30d,
        active_matches: activeMatches,
        messages_sent: totalMessages,
        open_safety_reports: openReports,
        published_events: publishedEvents,
        active_subscriptions: activeSubscriptions,
        plus_subscriptions: plusSubscribers,
        premium_subscriptions: premiumSubscribers,
      },
    });
  } catch (error) {
    console.error("Growth analytics query failed:", error instanceof Error ? error.message : "unknown");
    return respond(500, { error: "Unable to load aggregate analytics" });
  }
});
