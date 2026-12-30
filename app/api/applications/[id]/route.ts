import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { getDb, saveDb } from "@/lib/db/store";
import { updateApplicationStatusAction } from "@/lib/db/actions";
import { updateApplicationStatusSchema } from "@/lib/validation/schemas";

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
  const parsed = updateApplicationStatusSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid status value", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  const db = getDb();
  const result = updateApplicationStatusAction(user, id, parsed.data.status, db);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.statusCode });
  }

  saveDb(db);
  return NextResponse.json({ application: result.application });
}
