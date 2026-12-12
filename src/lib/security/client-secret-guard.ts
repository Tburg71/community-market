/**
 * Environment variable names that must never appear in client components (T10.3).
 */
export const FORBIDDEN_CLIENT_ENV_NAMES = [
  "AUTH_SECRET",
  "DATABASE_URL",
  "DATABASE_URL_UNPOOLED",
  "R2_ACCESS_KEY_ID",
  "R2_SECRET_ACCESS_KEY",
  "MUX_TOKEN_SECRET",
  "MUX_WEBHOOK_SIGNING_SECRET",
  "TWILIO_AUTH_TOKEN",
  "TWILIO_ACCOUNT_SID",
  "CRON_SECRET",
] as const;

const FORBIDDEN_PATTERN = new RegExp(
  `process\\.env\\.(${FORBIDDEN_CLIENT_ENV_NAMES.join("|")})`,
  "g",
);

export function findForbiddenClientEnvReferences(source: string): string[] {
  const hits = new Set<string>();
  for (const match of source.matchAll(FORBIDDEN_PATTERN)) {
    const name = match[1];
    if (name) hits.add(name);
  }
  return [...hits].sort();
}