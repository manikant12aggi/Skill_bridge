import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { hydrateDbFromSupabase, saveDb } from "@/lib/db/store";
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

  const db = await hydrateDbFromSupabase();
  const app = db.applications.find((a) => a.id === id);
  if (!app) {
    return NextResponse.json({ error: "Application not found." }, { status: 404 });
  }

  if (parsed.data.status) {
    const result = updateApplicationStatusAction(user, id, parsed.data.status, db);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.statusCode });
    }
  }

  if (
    parsed.data.interviewScheduledAt !== undefined ||
    parsed.data.interviewMeetingUrl !== undefined
  ) {
    const opp = db.opportunities.find((o) => o.id === app.opportunityId);
    if (!opp || (opp.ownerUserId !== user.id && user.role !== "platform_admin")) {
      return NextResponse.json(
        { error: "Forbidden: only opportunity owner can schedule interviews." },
        { status: 403 }
      );
    }
    if (parsed.data.interviewScheduledAt !== undefined) {
      app.interviewScheduledAt = parsed.data.interviewScheduledAt.trim() || undefined;
    }
    if (parsed.data.interviewMeetingUrl !== undefined) {
      app.interviewMeetingUrl = parsed.data.interviewMeetingUrl.trim() || undefined;
    }
    app.updatedAt = new Date().toISOString();
    db.notifications.push({
      id: `notif-${Date.now()}`,
      userId: app.userId,
      type: "interview_scheduled",
      title: `Interview scheduled for ${opp.title}`,
      body: app.interviewScheduledAt
        ? `Slot: ${app.interviewScheduledAt}`
        : "Interview details updated.",
      link: "/student",
      isRead: false,
      createdAt: app.updatedAt,
    });
  }

  saveDb(db);
  return NextResponse.json({ application: app });
}
