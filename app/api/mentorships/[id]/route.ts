import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/session";
import { hydrateDbFromSupabase, saveDb } from "@/lib/db/store";

const updateSchema = z.object({
  status: z.enum(["active", "completed", "declined"]).optional(),
  scheduledAt: z.string().max(120).optional(),
  meetingUrl: z.string().max(300).optional(),
});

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
  const parsed = updateSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid mentorship update." }, { status: 400 });
  }

  const db = await hydrateDbFromSupabase();
  const mentorship = db.mentorships.find((m) => m.id === id);
  if (!mentorship) {
    return NextResponse.json({ error: "Mentorship not found." }, { status: 404 });
  }

  const isMentor = mentorship.mentorUserId === user.id;
  const isMentee = mentorship.menteeUserId === user.id;
  const isAdmin = user.role === "platform_admin";

  if (!isMentor && !isAdmin && !(isMentee && parsed.data.status === "completed")) {
    return NextResponse.json(
      { error: "Forbidden: not authorized to update this mentorship." },
      { status: 403 }
    );
  }

  if (parsed.data.status) {
    mentorship.status = parsed.data.status;
  }
  if ((isMentor || isAdmin) && parsed.data.scheduledAt !== undefined) {
    mentorship.scheduledAt = parsed.data.scheduledAt.trim() || undefined;
  }
  if ((isMentor || isAdmin) && parsed.data.meetingUrl !== undefined) {
    mentorship.meetingUrl = parsed.data.meetingUrl.trim() || undefined;
  }

  const now = new Date().toISOString();
  const recipientId = isMentor ? mentorship.menteeUserId : mentorship.mentorUserId;
  const recipient = db.users.find((u) => u.id === recipientId);

  db.notifications.push({
    id: `notif-${Date.now()}`,
    userId: recipientId,
    type: "mentorship_status",
    title: parsed.data.status
      ? `Mentorship ${parsed.data.status}`
      : "Mentorship schedule updated",
    body: mentorship.scheduledAt
      ? `${user.name} updated "${mentorship.topic}" (${mentorship.scheduledAt}).`
      : `${user.name} updated "${mentorship.topic}".`,
    link:
      recipient?.role === "student"
        ? "/student"
        : recipient?.role === "academic"
        ? "/academic"
        : "/industry",
    isRead: false,
    createdAt: now,
  });

  db.auditLogs.push({
    id: `aud-${Date.now()}`,
    actorId: user.id,
    actorName: user.name,
    action: "mentorship.updated",
    entityType: "mentorship",
    entityId: mentorship.id,
    metadata: { status: mentorship.status, scheduledAt: mentorship.scheduledAt },
    createdAt: now,
  });

  saveDb(db);
  return NextResponse.json({ mentorship });
}
