import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { hydrateDbFromSupabase, saveDb } from "@/lib/db/store";
import { checkRateLimit } from "@/lib/auth/access-control";
import { generateAiLearningPlan } from "@/lib/ai/gemini";

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (user.role !== "student") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const rl = checkRateLimit(`ai-plan:${user.id}`, 10, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "AI rate limit exceeded." }, { status: 429 });
  }

  const body = (await req.json().catch(() => ({}))) as { targetRoleId?: string };
  const db = await hydrateDbFromSupabase();
  const profile = db.studentProfiles.find((p) => p.userId === user.id);
  const targetRoleId =
    body.targetRoleId ?? profile?.targetRoles[0] ?? "ROLE_HEALTH_DATA_ANALYST";

  const plan = await generateAiLearningPlan(user.id, targetRoleId, db);
  saveDb(db);

  return NextResponse.json({ plan }, { status: 201 });
}
