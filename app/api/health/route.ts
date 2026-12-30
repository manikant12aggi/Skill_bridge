import { NextResponse } from "next/server";
import { hydrateDbFromSupabase, isSupabaseConfigured } from "@/lib/db/store";
import { getSupabaseConnectionStatus } from "@/lib/supabase/server";

export async function GET() {
  const [db, supabase] = await Promise.all([
    hydrateDbFromSupabase(),
    getSupabaseConnectionStatus(),
  ]);

  return NextResponse.json({
    status: "ok",
    mode: isSupabaseConfigured() ? "supabase" : "demo",
    supabase,
    counts: {
      skills: 90,
      opportunities: db.opportunities.length,
      users: db.users.length,
    },
  });
}
