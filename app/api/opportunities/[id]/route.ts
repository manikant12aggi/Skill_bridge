import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/session";
import { canManageOpportunity } from "@/lib/auth/access-control";
import { hydrateDbFromSupabase, saveDb } from "@/lib/db/store";
import { validateSkillIds } from "@/lib/skills/taxonomy";

const updateOpportunitySchema = z.object({
  title: z.string().trim().min(4).max(140).optional(),
  description: z.string().trim().min(15).max(4000).optional(),
  location: z.string().trim().min(2).max(120).optional(),
  workMode: z.enum(["remote", "hybrid", "onsite"]).optional(),
  duration: z.string().trim().min(2).max(80).optional(),
  stipendOrPay: z.string().trim().min(2).max(100).optional(),
  targetRoleId: z.string().trim().min(1).optional(),
  status: z.enum(["open", "closed", "draft"]).optional(),
  eligibility: z
    .object({
      minCgpa: z.number().min(0).max(10).optional(),
      minSemester: z.number().int().min(1).max(12).optional(),
      allowedBranches: z.array(z.string()).optional(),
      workModes: z.array(z.enum(["remote", "hybrid", "onsite"])).optional(),
    })
    .optional(),
  requiredSkills: z
    .array(
      z.object({
        skillId: z.string().min(2),
        requiredLevel: z.number().int().min(10).max(100),
        weight: z.number().min(0.01).max(1),
        isRequired: z.boolean().default(true),
      })
    )
    .min(1)
    .max(15)
    .optional(),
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
  const parsed = updateOpportunitySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid opportunity update payload.", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  const db = await hydrateDbFromSupabase();
  const opp = db.opportunities.find((o) => o.id === id);
  if (!opp) {
    return NextResponse.json({ error: "Opportunity not found." }, { status: 404 });
  }

  if (!canManageOpportunity(user, opp)) {
    return NextResponse.json(
      { error: "Forbidden: you do not own this opportunity." },
      { status: 403 }
    );
  }

  if (parsed.data.requiredSkills) {
    const check = validateSkillIds(
      parsed.data.requiredSkills.map((s) => s.skillId)
    );
    if (check.rejected.length > 0) {
      return NextResponse.json(
        { error: `Unknown skill IDs rejected: ${check.rejected.join(", ")}` },
        { status: 400 }
      );
    }
    const totalWeight = parsed.data.requiredSkills.reduce(
      (acc, s) => acc + s.weight,
      0
    );
    opp.requiredSkills = parsed.data.requiredSkills.map((s) => ({
      ...s,
      weight: totalWeight > 0 ? Number((s.weight / totalWeight).toFixed(4)) : 1,
    }));
  }

  if (parsed.data.title !== undefined) opp.title = parsed.data.title;
  if (parsed.data.description !== undefined)
    opp.description = parsed.data.description;
  if (parsed.data.location !== undefined) opp.location = parsed.data.location;
  if (parsed.data.workMode !== undefined) opp.workMode = parsed.data.workMode;
  if (parsed.data.duration !== undefined) opp.duration = parsed.data.duration;
  if (parsed.data.stipendOrPay !== undefined)
    opp.stipendOrPay = parsed.data.stipendOrPay;
  if (parsed.data.targetRoleId !== undefined)
    opp.targetRoleId = parsed.data.targetRoleId;
  if (parsed.data.status !== undefined) opp.status = parsed.data.status;
  if (parsed.data.eligibility !== undefined)
    opp.eligibility = { ...opp.eligibility, ...parsed.data.eligibility };

  db.auditLogs.push({
    id: `aud-${Date.now()}`,
    actorId: user.id,
    actorName: user.name,
    action: "opportunity.updated",
    entityType: "opportunity",
    entityId: opp.id,
    metadata: { status: opp.status, title: opp.title },
    createdAt: new Date().toISOString(),
  });

  saveDb(db);
  return NextResponse.json({ opportunity: opp });
}
