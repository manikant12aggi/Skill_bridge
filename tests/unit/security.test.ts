import fs from "node:fs";
import path from "node:path";
import { describe, it, expect } from "vitest";

function walkFiles(dir: string, exts: string[]): string[] {
  if (!fs.existsSync(dir)) return [];
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (["node_modules", ".next", ".git"].includes(entry.name)) continue;
      results.push(...walkFiles(full, exts));
    } else if (exts.some((ext) => entry.name.endsWith(ext))) {
      results.push(full);
    }
  }
  return results;
}

describe("Security Checks (TC-12): Zero Secret Exposure in Client Code", () => {
  it("never references GEMINI_API_KEY or SUPABASE_SERVICE_ROLE_KEY in client components or NEXT_PUBLIC_*", () => {
    const root = process.cwd();
    const clientDirs = [path.join(root, "components"), path.join(root, "app")];
    const files = clientDirs.flatMap((d) => walkFiles(d, [".ts", ".tsx"]));

    for (const file of files) {
      const content = fs.readFileSync(file, "utf8");
      // Never leak NEXT_PUBLIC_GEMINI_API_KEY or NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY
      expect(content).not.toContain("NEXT_PUBLIC_GEMINI_API_KEY");
      expect(content).not.toContain("NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY");

      // Any file marked "use client" must never reference server-only secret env vars
      if (content.includes('"use client"') || content.includes("'use client'")) {
        expect(content).not.toContain("GEMINI_API_KEY");
        expect(content).not.toContain("SUPABASE_SERVICE_ROLE_KEY");
      }
    }
  });
});
