import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { hydrateDbFromSupabase, saveDb } from "@/lib/db/store";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const db = await hydrateDbFromSupabase();
  const savedOpportunityIds = (db.savedOpportunities ?? [])
    .filter((b) => b.userId === user.id)
    .map((b) => b.opportunityId);
  return NextResponse.json({ savedOpportunityIds });
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = (await req.json().catch(() => ({}))) as {
    opportunityId?: string;
  };
  if (!body.opportunityId) {
    return NextResponse.json(
      { error: "opportunityId is required." },
      { status: 400 }
    );
  }

  const db = await hydrateDbFromSupabase();
  if (!db.savedOpportunities) db.savedOpportunities = [];

  const existingIndex = db.savedOpportunities.findIndex(
    (b) => b.userId === user.id && b.opportunityId === body.opportunityId
  );

  let saved = false;
  if (existingIndex >= 0) {
    db.savedOpportunities.splice(existingIndex, 1);
  } else {
    db.savedOpportunities.push({
      id: `bm-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      userId: user.id,
      opportunityId: body.opportunityId,
      createdAt: new Date().toISOString(),
    });
    saved = true;
  }

  saveDb(db);
  const savedOpportunityIds = db.savedOpportunities
    .filter((b) => b.userId === user.id)
    .map((b) => b.opportunityId);

  return NextResponse.json({ saved, savedOpportunityIds });
}
