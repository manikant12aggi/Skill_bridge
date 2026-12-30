import { NextResponse } from "next/server";
import { resetDemoDb } from "@/lib/db/store";

export async function POST() {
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
