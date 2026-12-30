import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { getDb } from "@/lib/db/store";
import { canVerifyEntities } from "@/lib/auth/access-control";
import { computeInstitutionAnalytics } from "@/lib/analytics/institution";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!canVerifyEntities(user)) {
    return NextResponse.json({ error: "Forbidden: institution or platform admin required." }, { status: 403 });
  }

  const db = getDb();
  const analytics = computeInstitutionAnalytics(db);
  const cohorts = db.cohorts;

  return NextResponse.json({
    institution: db.institutions[0],
    cohorts,
    analytics,
  });
}
