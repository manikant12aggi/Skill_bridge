import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/session";
import { hydrateDbFromSupabase, saveDb } from "@/lib/db/store";
import type { PortalDatabase } from "@/lib/db/seed-data";
import type { User } from "@/lib/types/domain";

const postMessageSchema = z.object({
  contextType: z.enum(["application", "mentorship"]),
  contextId: z.string().min(2),
  body: z.string().trim().min(1).max(1500),
});

function resolveThreadAccess(
  user: User,
  contextType: "application" | "mentorship",
  contextId: string,
  db: PortalDatabase
): { allowed: boolean; recipientId?: string; link?: string; title?: string } {
  if (contextType === "application") {
    const app = db.applications.find((a) => a.id === contextId);
    if (!app) return { allowed: false };
    const opp = db.opportunities.find((o) => o.id === app.opportunityId);
    const isApplicant = app.userId === user.id;
    const isOwner = Boolean(opp && opp.ownerUserId === user.id);
    const isAdmin =
      user.role === "platform_admin" || user.role === "institution_admin";
    if (!isApplicant && !isOwner && !isAdmin) return { allowed: false };

    const recipientId = isApplicant ? opp?.ownerUserId : app.userId;
    const recipient = db.users.find((u) => u.id === recipientId);
    return {
      allowed: true,
      recipientId,
      title: opp?.title ?? "Application Thread",
      link:
        recipient?.role === "industry"
          ? "/industry"
          : recipient?.role === "academic"
          ? "/academic"
          : "/student",
    };
  }

  const ment = db.mentorships.find((m) => m.id === contextId);
  if (!ment) return { allowed: false };
  const isMentor = ment.mentorUserId === user.id;
  const isMentee = ment.menteeUserId === user.id;
  const isAdmin =
    user.role === "platform_admin" || user.role === "institution_admin";
  if (!isMentor && !isMentee && !isAdmin) return { allowed: false };

  const recipientId = isMentor ? ment.menteeUserId : ment.mentorUserId;
  const recipient = db.users.find((u) => u.id === recipientId);
  return {
    allowed: true,
    recipientId,
    title: ment.topic,
    link:
      recipient?.role === "student"
        ? "/student"
        : recipient?.role === "academic"
        ? "/academic"
        : "/industry",
  };
}

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const contextType = req.nextUrl.searchParams.get("contextType");
  const contextId = req.nextUrl.searchParams.get("contextId");
  if (
    (contextType !== "application" && contextType !== "mentorship") ||
    !contextId
  ) {
    return NextResponse.json(
      { error: "contextType and contextId are required." },
      { status: 400 }
    );
  }

  const db = await hydrateDbFromSupabase();
  const access = resolveThreadAccess(user, contextType, contextId, db);
  if (!access.allowed) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const messages = (db.messages ?? []).filter(
    (m) => m.contextType === contextType && m.contextId === contextId
  );
  return NextResponse.json({ messages });
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const json = await req.json().catch(() => null);
  const parsed = postMessageSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Message body cannot be empty." },
      { status: 400 }
    );
  }

  const db = await hydrateDbFromSupabase();
  const access = resolveThreadAccess(
    user,
    parsed.data.contextType,
    parsed.data.contextId,
    db
  );
  if (!access.allowed) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const now = new Date().toISOString();
  const msg = {
    id: `msg-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    contextType: parsed.data.contextType,
    contextId: parsed.data.contextId,
    senderId: user.id,
    senderName: user.name,
    senderRole: user.role,
    body: parsed.data.body,
    createdAt: now,
  };

  if (!db.messages) db.messages = [];
  db.messages.push(msg);

  if (access.recipientId && access.recipientId !== user.id) {
    db.notifications.push({
      id: `notif-${Date.now()}`,
      userId: access.recipientId,
      type: "new_message",
      title: `New message from ${user.name}`,
      body: `${access.title ?? "Thread"}: ${msg.body.slice(0, 100)}`,
      link: access.link,
      isRead: false,
      createdAt: now,
    });
  }

  saveDb(db);
  return NextResponse.json({ message: msg }, { status: 201 });
}
