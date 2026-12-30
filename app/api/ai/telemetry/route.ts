import { NextResponse } from "next/server";
import { hydrateDbFromSupabase } from "@/lib/db/store";
import { getAiTelemetry } from "@/lib/ai/gemini";

export const dynamic = "force-dynamic";

export async function GET() {
  const db = await hydrateDbFromSupabase();
  const telemetry = getAiTelemetry(db);
  return NextResponse.json({ telemetry });
}
