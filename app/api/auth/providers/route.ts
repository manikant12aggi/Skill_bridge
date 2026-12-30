import { NextResponse } from "next/server";
import { getSupabasePublicConfig } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const config = getSupabasePublicConfig();
  if (!config) {
    return NextResponse.json({
      email: true,
      google: false,
      supabaseConfigured: false,
    });
  }

  try {
    const res = await fetch(`${config.url}/auth/v1/settings`, {
      headers: {
        apikey: config.anonKey,
      },
      cache: "no-store",
    });

    if (!res.ok) {
      return NextResponse.json({
        email: true,
        google: false,
        supabaseConfigured: true,
      });
    }

    const settings = (await res.json()) as {
      external?: {
        email?: boolean;
        google?: boolean;
      };
    };

    return NextResponse.json({
      email: settings.external?.email ?? true,
      google: Boolean(settings.external?.google),
      supabaseConfigured: true,
    });
  } catch {
    return NextResponse.json({
      email: true,
      google: false,
      supabaseConfigured: true,
    });
  }
}
