import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { hydrateDbFromSupabase, saveDb } from "@/lib/db/store";
import { checkRateLimit } from "@/lib/auth/access-control";
import { extractOpportunitySkills } from "@/lib/ai/gemini";

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (user.role !== "industry" && user.role !== "platform_admin" && user.role !== "academic") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const rl = checkRateLimit(`ai-parse:${user.id}`, 15, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "AI rate limit exceeded." }, { status: 429 });
  }

  const body = (await req.json().catch(() => ({}))) as { description?: string };
  if (!body.description || body.description.trim().length < 10) {
    return NextResponse.json(
      { error: "Provide at least 10 characters in description." },
      { status: 400 }
    );
  }

  const db = await hydrateDbFromSupabase();
  const result = await extractOpportunitySkills(body.description, db);
  saveDb(db);

  return NextResponse.json(result);
}
