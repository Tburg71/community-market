const REASON_MIN = 3;
const REASON_MAX = 2000;

export function validateAdminReason(reason: string): string | null {
  const trimmed = reason.trim();
  if (trimmed.length < REASON_MIN) {
    return `Reason must be at least ${REASON_MIN} characters`;
  }
  if (trimmed.length > REASON_MAX) {
    return `Reason must be at most ${REASON_MAX} characters`;
  }
  return null;
}