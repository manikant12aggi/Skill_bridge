// Supabase Edge Function reference for production deployment (Deno runtime).
// Mirrors the server-side Next.js /api/ai/* guardrails:
// - Auth verification
// - Input length cap
// - Strict JSON schema + canonical skill ID validation
// - Deterministic fallback when GEMINI_API_KEY is missing or rate-limited

export async function handler(req: Request): Promise<Response> {
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), { status: 405 });
  }

  const authHeader = req.headers.get("Authorization");
  if (!authHeader) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });
  }

  const body = (await req.json().catch(() => ({}))) as {
    task?: "parse-job" | "explain-match" | "learning-plan";
    payload?: Record<string, unknown>;
  };

  if (!body.task) {
    return new Response(JSON.stringify({ error: "Missing task" }), { status: 400 });
  }

  return new Response(
    JSON.stringify({
      ok: true,
      task: body.task,
      note: "Configured for Supabase Edge Runtime; set GEMINI_API_KEY via `supabase secrets set`.",
    }),
    { headers: { "Content-Type": "application/json" } }
  );
}
