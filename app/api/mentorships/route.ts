import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/session";
import { hydrateDbFromSupabase, saveDb } from "@/lib/db/store";

const createMentorshipSchema = z.object({
  mentorUserId: z.string().min(2),
  topic: z.string().trim().min(4).max(240),
  opportunityId: z.string().optional(),
});

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const db = await hydrateDbFromSupabase();

  const visible = db.mentorships
    .filter(
      (m) =>
        user.role === "platform_admin" ||
        user.role === "institution_admin" ||
        m.mentorUserId === user.id ||
        m.menteeUserId === user.id
    )
    .map((m) => {
      const mentor = db.users.find((u) => u.id === m.mentorUserId);
      const mentee = db.users.find((u) => u.id === m.menteeUserId);
      const opp = m.opportunityId
        ? db.opportunities.find((o) => o.id === m.opportunityId)
        : undefined;
      return {
        ...m,
        mentorName: mentor?.name ?? "Mentor",
        mentorRole: mentor?.role ?? "industry",
        menteeName: mentee?.name ?? "Student",
        opportunityTitle: opp?.title,
      };
    });

  const mentors = db.users
    .filter(
      (u) =>
        u.status === "active" &&
        u.id !== user.id &&
        (u.role === "industry" || u.role === "academic")
    )
    .map((u) => {
      const company = db.companies.find((c) => c.ownerUserId === u.id);
      const faculty = db.facultyProfiles.find((f) => f.userId === u.id);
      return {
        id: u.id,
        name: u.name,
        role: u.role,
        organization:
          company?.name ?? faculty?.discipline ?? "Partner Mentor",
      };
    });

  return NextResponse.json({ mentorships: visible, mentors });
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (user.role !== "student" && user.role !== "platform_admin") {
    return NextResponse.json(
      { error: "Only students can request 1-to-1 mentorship sessions." },
      { status: 403 }
    );
  }

  const json = await req.json().catch(() => null);
  const parsed = createMentorshipSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Provide a mentor and a topic (at least 4 characters)." },
      { status: 400 }
    );
  }

  const db = await hydrateDbFromSupabase();
  const mentor = db.users.find(
    (u) =>
      u.id === parsed.data.mentorUserId &&
      u.status === "active" &&
      (u.role === "industry" || u.role === "academic")
  );
  if (!mentor) {
    return NextResponse.json({ error: "Selected mentor not found." }, { status: 404 });
  }

  const now = new Date().toISOString();
  const mentorship = {
    id: `ment-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    mentorUserId: mentor.id,
    menteeUserId: user.id,
    opportunityId: parsed.data.opportunityId,
    topic: parsed.data.topic,
    status: "requested" as const,
    createdAt: now,
  };

  db.mentorships.unshift(mentorship);
  db.notifications.push({
    id: `notif-${Date.now()}`,
    userId: mentor.id,
    type: "mentorship_requested",
    title: "New Mentorship Request",
    body: `${user.name} requested mentorship on "${mentorship.topic}".`,
    link: mentor.role === "academic" ? "/academic" : "/industry",
    isRead: false,
    createdAt: now,
  });
  db.auditLogs.push({
    id: `aud-${Date.now()}`,
    actorId: user.id,
    actorName: user.name,
    action: "mentorship.requested",
    entityType: "mentorship",
    entityId: mentorship.id,
    metadata: { mentorUserId: mentor.id },
    createdAt: now,
  });

  saveDb(db);
  return NextResponse.json({ mentorship }, { status: 201 });
}
