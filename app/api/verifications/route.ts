import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { hydrateDbFromSupabase } from "@/lib/db/store";
import { canVerifyEntities } from "@/lib/auth/access-control";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!canVerifyEntities(user)) {
    return NextResponse.json({ error: "Forbidden: admin role required." }, { status: 403 });
  }

  const db = await hydrateDbFromSupabase();
  const companies = db.companies.map((c) => ({
    ...c,
    ownerName: db.users.find((u) => u.id === c.ownerUserId)?.name ?? "Unknown",
  }));
  const evidence = db.skillEvidence
    .filter((e) => e.source === "certificate" || e.source === "project")
    .map((e) => ({
      ...e,
      studentName: db.users.find((u) => u.id === e.userId)?.name ?? "Student",
    }));

  return NextResponse.json({
    companies,
    evidence,
    auditLogs: db.auditLogs.slice().reverse().slice(0, 30),
  });
}
