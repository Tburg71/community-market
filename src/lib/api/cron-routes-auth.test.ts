import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

const CRON_API_ROOT = join(process.cwd(), "src/app/api/cron");

function listCronRouteFiles(dir: string): string[] {
  const entries = readdirSync(dir);
  const files: string[] = [];
  for (const name of entries) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) {
      files.push(...listCronRouteFiles(full));
    } else if (name === "route.ts") {
      files.push(full);
    }
  }
  return files;
}

describe("cron route auth (post-#93 shared helper)", () => {
  it("every /api/cron route uses isCronAuthorized from cron-auth.ts", () => {
    const routeFiles = listCronRouteFiles(CRON_API_ROOT);
    expect(routeFiles.length).toBeGreaterThan(0);

    const offenders: string[] = [];
    for (const file of routeFiles) {
      const source = readFileSync(file, "utf8");
      const usesHelper =
        source.includes('from "@/lib/api/cron-auth"') &&
        source.includes("isCronAuthorized");
      const inlinesBearerCheck =
        /authorization/.test(source) &&
        /CRON_SECRET/.test(source) &&
        !source.includes("isCronAuthorized");

      if (!usesHelper || inlinesBearerCheck) {
        offenders.push(file.replace(`${process.cwd()}/`, ""));
      }
    }

    expect(offenders).toEqual([]);
  });
});