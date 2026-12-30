import { NextRequest, NextResponse } from "next/server";
import { CANONICAL_SKILLS, getSkillCategories, normalizeSkillInput } from "@/lib/skills/taxonomy";

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get("q")?.trim() ?? "";
  const category = req.nextUrl.searchParams.get("category")?.trim() ?? "";

  let skills = CANONICAL_SKILLS;
  if (category) {
    skills = skills.filter((s) => s.category === category);
  }
  if (q) {
    const normalized = normalizeSkillInput(q);
    const lower = q.toLowerCase();
    skills = skills.filter(
      (s) =>
        s.id === normalized?.id ||
        s.canonicalName.toLowerCase().includes(lower) ||
        s.synonyms.some((syn) => syn.toLowerCase().includes(lower))
    );
  }

  return NextResponse.json({
    skills,
    categories: getSkillCategories(),
    total: CANONICAL_SKILLS.length,
  });
}
