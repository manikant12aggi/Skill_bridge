import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { hydrateDbFromSupabase, saveDb } from "@/lib/db/store";
import { canReadApplication, checkRateLimit } from "@/lib/auth/access-control";
import { applyToOpportunity } from "@/lib/db/actions";
import { createApplicationSchema } from "@/lib/validation/schemas";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const db = await hydrateDbFromSupabase();
  const visible = db.applications
    .filter((app) => canReadApplication(user, app, db))
    .map((app) => {
      const opp = db.opportunities.find((o) => o.id === app.opportunityId);
      const applicant = db.users.find((u) => u.id === app.userId);
      const feedback = db.feedback.find((f) => f.applicationId === app.id);
      return {
        ...app,
        opportunityTitle: opp?.title ?? "Opportunity",
        opportunityType: opp?.type ?? "internship",
        companyName: opp?.companyName ?? "Partner",
        applicantName: applicant?.name ?? "Applicant",
        feedback,
      };
    });

  return NextResponse.json({ applications: visible });
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (user.role !== "student" && user.role !== "academic") {
    return NextResponse.json(
      { error: "Only students and academicians can submit applications." },
      { status: 403 }
    );
  }

  const rl = checkRateLimit(`apply:${user.id}`, 20, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Too many applications; try again shortly." }, { status: 429 });
  }

  const json = await req.json().catch(() => null);
  const parsed = createApplicationSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid application request", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  const db = await hydrateDbFromSupabase();
  const result = applyToOpportunity(
    user,
    parsed.data.opportunityId,
    parsed.data.coverNote,
    parsed.data.academicDetails,
    db
  );

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.statusCode });
  }

  saveDb(db);
  return NextResponse.json({ application: result.application }, { status: 201 });
}
