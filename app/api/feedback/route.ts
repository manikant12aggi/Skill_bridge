import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { hydrateDbFromSupabase, saveDb } from "@/lib/db/store";
import { submitPostOutcomeFeedbackAction } from "@/lib/db/actions";
import { createFeedbackSchema } from "@/lib/validation/schemas";
import { validateSkillIds } from "@/lib/skills/taxonomy";

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (user.role !== "industry" && user.role !== "platform_admin") {
    return NextResponse.json({ error: "Only industry mentors can submit outcome feedback." }, { status: 403 });
  }

  const json = await req.json().catch(() => null);
  const parsed = createFeedbackSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid feedback payload", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  const validSkillIds = new Set(
    validateSkillIds(Object.keys(parsed.data.skillRatings)).valid
  );
  const sanitizedRatings: Record<string, number> = {};
  for (const [k, v] of Object.entries(parsed.data.skillRatings)) {
    if (validSkillIds.has(k)) {
      sanitizedRatings[k] = v;
    }
  }

  const db = await hydrateDbFromSupabase();
  const result = submitPostOutcomeFeedbackAction(
    user,
    {
      ...parsed.data,
      skillRatings: sanitizedRatings,
    },
    db
  );

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.statusCode });
  }

  saveDb(db);
  return NextResponse.json({ feedback: result.feedback }, { status: 201 });
}
