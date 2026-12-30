import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { hydrateDbFromSupabase, saveDb } from "@/lib/db/store";
import { checkRateLimit } from "@/lib/auth/access-control";
import {
  buildStudentSkillProfile,
  scoreOpportunityForStudent,
} from "@/lib/matching/engine";
import {
  evaluateMockInterview,
  generateMockInterview,
} from "@/lib/ai/gemini";
import { enforceAiQuota } from "@/lib/billing/plans";
import { isValidSkillId } from "@/lib/skills/taxonomy";
import { Opportunity } from "@/lib/types/domain";

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rl = checkRateLimit(`ai-interview:${user.id}`, 25, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "AI rate limit exceeded." }, { status: 429 });
  }

  const body = (await req.json().catch(() => ({}))) as {
    action?: "generate" | "evaluate";
    opportunityId?: string;
    targetRoleId?: string;
    customRoleTitle?: string;
    skillIds?: string[];
    question?: string;
    answerText?: string;
  };

  const db = await hydrateDbFromSupabase();
  const quotaBlocked = enforceAiQuota(db, user);
  if (quotaBlocked) return quotaBlocked;
  let foundOpp: Opportunity | undefined = body.opportunityId
    ? db.opportunities.find((o) => o.id === body.opportunityId)
    : undefined;

  if (body.opportunityId && !foundOpp) {
    return NextResponse.json({ error: "Opportunity not found." }, { status: 404 });
  }

  let targetOpp: Opportunity;
  if (foundOpp) {
    targetOpp = foundOpp;
  } else {
    const matchedRole = body.targetRoleId
      ? db.roles.find((r) => r.id === body.targetRoleId)
      : undefined;
    const roleTitle =
      body.customRoleTitle?.trim() ||
      matchedRole?.name ||
      "";

    if (!roleTitle) {
      return NextResponse.json(
        { error: "Provide opportunityId, targetRoleId, or customRoleTitle." },
        { status: 400 }
      );
    }

    const explicitSkills = (body.skillIds ?? []).filter((id) => isValidSkillId(id));
    const roleSkills = matchedRole
      ? Object.entries(matchedRole.skillWeights).map(([skillId, weight]) => ({
          skillId,
          requiredLevel: 70,
          weight,
          isRequired: true,
        }))
      : [];

    const requiredSkills =
      explicitSkills.length > 0
        ? explicitSkills.slice(0, 5).map((skillId) => ({
            skillId,
            requiredLevel: 70,
            weight: 1,
            isRequired: true,
          }))
        : roleSkills.length > 0
        ? roleSkills
        : [
            { skillId: "COMM_TECH_WRITE", requiredLevel: 65, weight: 1, isRequired: true },
            { skillId: "DATA_STATS", requiredLevel: 65, weight: 1, isRequired: false },
          ];

    targetOpp = {
      id: `custom-${matchedRole?.id ?? "role"}`,
      ownerUserId: user.id,
      audience: "student",
      title: roleTitle,
      type: "job",
      description: matchedRole?.description ?? `Custom mock interview session for ${roleTitle}.`,
      workMode: "remote",
      location: "Remote",
      duration: "Session Practice",
      stipendOrPay: "N/A",
      targetRoleId: matchedRole?.id,
      learningOutcomes: [],
      eligibility: {},
      requiredSkills,
      status: "open",
      createdAt: new Date().toISOString(),
    };
  }

  if (body.action === "evaluate") {
    if (!body.question || !body.answerText || body.answerText.trim().length < 8) {
      return NextResponse.json(
        { error: "Provide both question and an answer (8+ characters)." },
        { status: 400 }
      );
    }
    const result = await evaluateMockInterview(
      targetOpp.title,
      body.question,
      body.answerText,
      db
    );
    saveDb(db);
    return NextResponse.json(result);
  }

  const profile = db.studentProfiles.find((p) => p.userId === user.id);
  const skillProfile = buildStudentSkillProfile(user.id, db);
  const match = profile
    ? scoreOpportunityForStudent(profile, skillProfile.verifiedLevels, targetOpp)
    : {
        opportunityId: targetOpp.id,
        eligible: true,
        failedConditions: [],
        score: 70,
        rawScore: 70,
        components: { skill: 70, eligibility: 100, role: 70, interest: 70, location: 70 },
        matchedSkills: [],
        missingSkills: [],
        skillGaps: [],
        summaryReason: "Profile pending",
        nextAction: "",
      };

  const result = await generateMockInterview(targetOpp, match, db);
  saveDb(db);
  return NextResponse.json(result);
}
