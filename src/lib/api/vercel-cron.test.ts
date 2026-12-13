import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

const EXPECTED_CRON_PATHS = [
  "/api/cron/batch-lifecycle",
  "/api/cron/bid-winner-expiry",
  "/api/cron/sms-deferred",
  "/api/cron/pickup-reminders",
  "/api/cron/keyword-alert-reset",
  "/api/cron/media-orphan-cleanup",
  "/api/cron/trust-badges",
  "/api/cron/triage-signals",
  "/api/cron/queue-expiry",
  "/api/cron/plan-expiry-sms",
] as const;

describe("vercel.json production cron schedule", () => {
  it("lists every POST /api/cron/* route with a schedule", () => {
    const raw = readFileSync(join(process.cwd(), "vercel.json"), "utf8");
    const config = JSON.parse(raw) as { crons: { path: string; schedule: string }[] };
    const paths = config.crons.map((c) => c.path).sort();
    expect(paths).toEqual([...EXPECTED_CRON_PATHS].sort());
    for (const entry of config.crons) {
      expect(entry.schedule.length).toBeGreaterThan(0);
    }
  });
});