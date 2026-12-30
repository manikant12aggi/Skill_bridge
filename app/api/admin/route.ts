import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser, sanitizeUser } from "@/lib/auth/session";
import { hydrateDbFromSupabase, saveDb } from "@/lib/db/store";
import { getUserEffectiveTier } from "@/lib/billing/plans";

const adminPatchSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("set_user_status"),
    userId: z.string().min(1),
    status: z.enum(["active", "suspended"]),
  }),
  z.object({
    action: z.literal("set_user_role"),
    userId: z.string().min(1),
    role: z.enum(["student", "industry", "academic", "institution_admin", "platform_admin"]),
  }),
  z.object({
    action: z.literal("set_opportunity_status"),
    opportunityId: z.string().min(1),
    status: z.enum(["open", "closed", "draft"]),
  }),
]);

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (user.role !== "platform_admin") {
    return NextResponse.json({ error: "Forbidden: platform_admin required." }, { status: 403 });
  }

  const db = await hydrateDbFromSupabase();
  const users = db.users.map((u) => ({
    ...sanitizeUser(u),
    tier: getUserEffectiveTier(db, u.id),
  }));
  const transactions = db.paymentTransactions ?? [];
  const totalRevenueInr = transactions
    .filter((t) => t.status === "paid")
    .reduce((acc, t) => acc + t.amountInr, 0);

  return NextResponse.json({
    users,
    opportunities: db.opportunities,
    transactions,
    subscriptions: db.subscriptions ?? [],
    auditLogs: db.auditLogs.slice(0, 40),
    stats: {
      totalUsers: users.length,
      openOpportunities: db.opportunities.filter((o) => o.status === "open").length,
      paidSubscriptions: (db.subscriptions ?? []).filter(
        (s) => s.status === "active" && s.tier !== "free"
      ).length,
      totalRevenueInr,
    },
  });
}

export async function PATCH(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (user.role !== "platform_admin") {
    return NextResponse.json({ error: "Forbidden: platform_admin required." }, { status: 403 });
  }

  const json = await req.json().catch(() => null);
  const parsed = adminPatchSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid admin moderation payload.", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  const db = await hydrateDbFromSupabase();
  const now = new Date().toISOString();
  const data = parsed.data;

  if (data.action === "set_user_status") {
    const target = db.users.find((u) => u.id === data.userId);
    if (!target) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }
    if (target.id === user.id && data.status === "suspended") {
      return NextResponse.json(
        { error: "Cannot suspend your own active admin account." },
        { status: 400 }
      );
    }
    target.status = data.status;
    db.auditLogs.unshift({
      id: `audit-adm-${Date.now()}`,
      actorId: user.id,
      actorName: user.name,
      action: `USER_STATUS_${data.status.toUpperCase()}`,
      entityType: "user",
      entityId: target.id,
      metadata: { targetEmail: target.email },
      createdAt: now,
    });
  } else if (data.action === "set_user_role") {
    const target = db.users.find((u) => u.id === data.userId);
    if (!target) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }
    target.role = data.role;
    db.auditLogs.unshift({
      id: `audit-adm-${Date.now()}`,
      actorId: user.id,
      actorName: user.name,
      action: "USER_ROLE_CHANGED",
      entityType: "user",
      entityId: target.id,
      metadata: { role: data.role },
      createdAt: now,
    });
  } else if (data.action === "set_opportunity_status") {
    const opp = db.opportunities.find((o) => o.id === data.opportunityId);
    if (!opp) {
      return NextResponse.json({ error: "Opportunity not found." }, { status: 404 });
    }
    opp.status = data.status;
    db.auditLogs.unshift({
      id: `audit-adm-${Date.now()}`,
      actorId: user.id,
      actorName: user.name,
      action: `OPPORTUNITY_${data.status.toUpperCase()}`,
      entityType: "opportunity",
      entityId: opp.id,
      metadata: { title: opp.title },
      createdAt: now,
    });
  }

  saveDb(db);
  return NextResponse.json({ ok: true });
}
