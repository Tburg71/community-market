/** Normalize a US phone input to E.164 (+1XXXXXXXXXX). */
export function toE164UsPhone(raw: string): string | null {
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 10) {
    return `+1${digits}`;
  }
  if (digits.length === 11 && digits.startsWith("1")) {
    return `+${digits}`;
  }
  if (raw.startsWith("+") && /^\+\d{11,15}$/.test(raw.replace(/\s/g, ""))) {
    return raw.replace(/\s/g, "");
  }
  return null;
}