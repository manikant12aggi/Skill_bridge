import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { canVerifyEntities } from "@/lib/auth/access-control";
import { resetDemoDb } from "@/lib/db/store";

export async function POST() {
  if (process.env.DEMO_MODE !== "true") {
    return NextResponse.json(
      { error: "Demo reset is disabled outside DEMO_MODE." },
      { status: 403 }
    );
  }

  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!canVerifyEntities(user)) {
    return NextResponse.json(
      { error: "Forbidden: admin role required to reset demo data." },
      { status: 403 }
    );
  }

  const db = resetDemoDb();
  return NextResponse.json({
    ok: true,
    message: "Demo dataset restored to baseline.",
    counts: {
      opportunities: db.opportunities.length,
      applications: db.applications.length,
      evidence: db.skillEvidence.length,
    },
  });
}
