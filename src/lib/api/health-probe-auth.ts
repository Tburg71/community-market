import { isProductionRuntime } from "@/lib/runtime-env";

/** Guards `GET /api/health` — open in dev; bearer token required in production when configured. */
export function isHealthProbeAuthorized(request: Request): boolean {
  const secret = process.env.HEALTH_PROBE_SECRET?.trim();
  if (!secret) {
    return !isProductionRuntime();
  }
  const header = request.headers.get("authorization");
  return header === `Bearer ${secret}`;
}