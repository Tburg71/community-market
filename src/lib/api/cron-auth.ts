import { isProductionRuntime } from "@/lib/runtime-env";

/** Shared guard for Vercel cron / manual `POST /api/cron/*` invocations. */
export function isCronAuthorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return !isProductionRuntime();
  }
  const header = request.headers.get("authorization");
  return header === `Bearer ${secret}`;
}