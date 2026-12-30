import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { hydrateDbFromSupabase, saveDb } from "@/lib/db/store";
import { verifyQueueEntityAction } from "@/lib/db/actions";
import { verificationDecisionSchema } from "@/lib/validation/schemas";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const json = await req.json().catch(() => null);
  const parsed = verificationDecisionSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid verification decision", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  const db = await hydrateDbFromSupabase();
  const result = verifyQueueEntityAction(
    user,
    parsed.data.entityType,
    id,
    parsed.data.decision,
    db
  );

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.statusCode });
  }

  saveDb(db);
  return NextResponse.json({ ok: true, id, decision: parsed.data.decision });
}
