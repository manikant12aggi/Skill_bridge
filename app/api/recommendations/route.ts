import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { hydrateDbFromSupabase } from "@/lib/db/store";
import {
  buildStudentSkillProfile,
  rankOpportunitiesForStudent,
} from "@/lib/matching/engine";

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (user.role !== "student" && user.role !== "platform_admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const db = await hydrateDbFromSupabase();
  const typeFilter = req.nextUrl.searchParams.get("type")?.trim() ?? "";
  const modeFilter = req.nextUrl.searchParams.get("workMode")?.trim() ?? "";
  const search = req.nextUrl.searchParams.get("q")?.trim().toLowerCase() ?? "";
  const eligibleOnly = req.nextUrl.searchParams.get("eligibleOnly") === "true";

  let ranked = rankOpportunitiesForStudent(user.id, db, {
    includeIneligible: !eligibleOnly,
  });

  if (typeFilter) {
    ranked = ranked.filter((r) => r.opportunity.type === typeFilter);
  }
  if (modeFilter) {
    ranked = ranked.filter((r) => r.opportunity.workMode === modeFilter);
  }
  if (search) {
    ranked = ranked.filter(
      (r) =>
        r.opportunity.title.toLowerCase().includes(search) ||
        r.opportunity.description.toLowerCase().includes(search) ||
        (r.opportunity.companyName ?? "").toLowerCase().includes(search)
    );
  }

  const skillProfile = buildStudentSkillProfile(user.id, db);
  return NextResponse.json({
    recommendations: ranked,
    readinessScore: skillProfile.readinessScore,
    total: ranked.length,
  });
}
