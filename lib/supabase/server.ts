import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
export { createSupabaseAdminClient, isSupabaseServiceConfigured } from "./admin";

export interface SupabaseConnectionStatus {
  configured: boolean;
  serviceRoleConfigured: boolean;
  reachable: boolean;
  schemaReady: boolean;
  portalStateReady: boolean;
  error?: string;
}

export function getSupabasePublicConfig(): { url: string; anonKey: string } | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!url || !anonKey) return null;
  return { url, anonKey };
}

export async function createSupabaseServerClient() {
  const config = getSupabasePublicConfig();
  if (!config) return null;

  const cookieStore = await cookies();
  return createServerClient(config.url, config.anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Called from a Server Component where setting cookies is not allowed.
        }
      },
    },
  });
}

export async function getSupabaseConnectionStatus(): Promise<SupabaseConnectionStatus> {
  const config = getSupabasePublicConfig();
  const serviceRoleConfigured = Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY?.trim());
  if (!config) {
    return {
      configured: false,
      serviceRoleConfigured,
      reachable: false,
      schemaReady: false,
      portalStateReady: false,
    };
  }

  try {
    const headers = {
      apikey: config.anonKey,
      Authorization: `Bearer ${config.anonKey}`,
    };

    const [skillsRes, stateRes] = await Promise.all([
      fetch(`${config.url}/rest/v1/skills?select=id&limit=1`, {
        headers,
        cache: "no-store",
      }),
      fetch(`${config.url}/rest/v1/portal_state?select=id&limit=1`, {
        headers,
        cache: "no-store",
      }),
    ]);

    const schemaReady = skillsRes.ok;
    const portalStateReady = stateRes.ok || stateRes.status === 401 || stateRes.status === 403;

    let error: string | undefined;
    if (!schemaReady) {
      const text = await skillsRes.text().catch(() => "");
      error = text || `HTTP ${skillsRes.status}`;
    }

    return {
      configured: true,
      serviceRoleConfigured,
      reachable: true,
      schemaReady,
      portalStateReady,
      ...(error ? { error } : {}),
    };
  } catch (err) {
    return {
      configured: true,
      serviceRoleConfigured,
      reachable: false,
      schemaReady: false,
      portalStateReady: false,
      error: err instanceof Error ? err.message : "Failed to reach Supabase",
    };
  }
}
