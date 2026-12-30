import fs from "node:fs";
import path from "node:path";
import {
  createCleanDatabase,
  createInitialSeedData,
  PortalDatabase,
} from "@/lib/db/seed-data";
import {
  createSupabaseAdminClient,
  isSupabaseServiceConfigured,
} from "@/lib/supabase/admin";

const PORTAL_STATE_ROW_ID = "primary";

const globalForStore = globalThis as unknown as {
  __portalDb?: PortalDatabase;
  __portalHydratedFromSupabase?: boolean;
  __portalHydratePromise?: Promise<void>;
};

function getPersistPath(): string | null {
  if (process.env.NODE_ENV === "test") return null;
  return path.join(process.cwd(), ".portal-store.json");
}

function cloneClean(): PortalDatabase {
  return structuredClone(createCleanDatabase());
}

function cloneSeed(): PortalDatabase {
  return structuredClone(createInitialSeedData());
}

function syncDbToSupabase(db: PortalDatabase): void {
  if (process.env.NODE_ENV === "test" || !isSupabaseServiceConfigured()) return;
  const admin = createSupabaseAdminClient();
  if (!admin) return;

  void admin
    .from("portal_state")
    .upsert(
      {
        id: PORTAL_STATE_ROW_ID,
        data: db,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "id" }
    )
    .then(({ error }) => {
      if (error) {
        console.warn("[supabase] portal_state sync skipped:", error.message);
      }
    });
}

export async function hydrateDbFromSupabase(): Promise<PortalDatabase> {
  const localDb = getDb();
  if (
    process.env.NODE_ENV === "test" ||
    !isSupabaseServiceConfigured() ||
    globalForStore.__portalHydratedFromSupabase
  ) {
    return localDb;
  }

  if (!globalForStore.__portalHydratePromise) {
    globalForStore.__portalHydratePromise = (async () => {
      const admin = createSupabaseAdminClient();
      if (!admin) return;
      try {
        const { data, error } = await admin
          .from("portal_state")
          .select("data")
          .eq("id", PORTAL_STATE_ROW_ID)
          .maybeSingle();

        if (!error && data?.data) {
          globalForStore.__portalDb = data.data as PortalDatabase;
          globalForStore.__portalHydratedFromSupabase = true;
          const filePath = getPersistPath();
          if (filePath) {
            try {
              fs.writeFileSync(
                filePath,
                JSON.stringify(globalForStore.__portalDb, null, 2),
                "utf8"
              );
            } catch {
              // Ignore read-only filesystem errors
            }
          }
        } else if (!error && !data) {
          // Initialize remote row from current local database if table exists and is empty
          const { error: upsertError } = await admin.from("portal_state").upsert({
            id: PORTAL_STATE_ROW_ID,
            data: localDb,
            updated_at: new Date().toISOString(),
          });
          if (!upsertError) {
            globalForStore.__portalHydratedFromSupabase = true;
          }
        }
      } catch {
        // Keep local fallback if Supabase table is not migrated yet
      } finally {
        globalForStore.__portalHydratePromise = undefined;
      }
    })();
  }

  await globalForStore.__portalHydratePromise;
  return getDb();
}

export function getDb(): PortalDatabase {
  if (!globalForStore.__portalDb) {
    if (process.env.NODE_ENV === "test") {
      globalForStore.__portalDb = cloneSeed();
      return globalForStore.__portalDb;
    }

    const filePath = getPersistPath();
    if (filePath && fs.existsSync(filePath)) {
      try {
        const raw = fs.readFileSync(filePath, "utf8");
        globalForStore.__portalDb = JSON.parse(raw) as PortalDatabase;
      } catch {
        globalForStore.__portalDb = cloneClean();
      }
    } else {
      globalForStore.__portalDb = cloneClean();
    }
  }
  return globalForStore.__portalDb;
}

export function saveDb(db: PortalDatabase): void {
  globalForStore.__portalDb = db;
  const filePath = getPersistPath();
  if (filePath) {
    try {
      fs.writeFileSync(filePath, JSON.stringify(db, null, 2), "utf8");
    } catch {
      // Ignore read-only filesystem errors
    }
  }
  syncDbToSupabase(db);
}

export function resetDemoDb(): PortalDatabase {
  const fresh = process.env.NODE_ENV === "test" ? cloneSeed() : cloneClean();
  saveDb(fresh);
  return fresh;
}

export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim()
  );
}
