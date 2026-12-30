import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser, hashPassword } from "@/lib/auth/session";
import { hydrateDbFromSupabase, saveDb } from "@/lib/db/store";

const passwordSchema = z.object({
  password: z.string().min(6).max(120),
});

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const json = await req.json().catch(() => null);
  const parsed = passwordSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Password must be at least 6 characters." },
      { status: 400 }
    );
  }

  const db = await hydrateDbFromSupabase();
  const dbUser = db.users.find((u) => u.id === user.id);
  if (dbUser) {
    dbUser.passwordHash = hashPassword(parsed.data.password);
    db.auditLogs.push({
      id: `aud-${Date.now()}`,
      actorId: user.id,
      actorName: user.name,
      action: "auth.password_updated",
      entityType: "user",
      entityId: user.id,
      metadata: {},
      createdAt: new Date().toISOString(),
    });
    saveDb(db);
  }

  return NextResponse.json({ ok: true });
}
