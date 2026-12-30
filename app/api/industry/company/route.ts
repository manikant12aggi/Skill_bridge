import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { hydrateDbFromSupabase } from "@/lib/db/store";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (user.role !== "industry" && user.role !== "platform_admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const db = await hydrateDbFromSupabase();
  const company = db.companies.find((c) => c.ownerUserId === user.id) ?? null;
  const mentorships = db.mentorships.filter((m) => m.mentorUserId === user.id);
  return NextResponse.json({ company, mentorships });
}
