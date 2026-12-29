const MS_PER_HOUR = 3_600_000;

type WindowCounter = { count: number; windowStartMs: number };

const counters = new Map<string, WindowCounter>();

function readIntEnv(name: string, fallback: number): number {
  const raw = process.env[name];
  if (!raw) return fallback;
  const n = Number.parseInt(raw, 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

export function credentialLoginLimits() {
  return {
    perIpPerHour: readIntEnv("CREDENTIAL_LOGIN_MAX_PER_HOUR_PER_IP", 60),
    perIdentifierPerHour: readIntEnv(
      "CREDENTIAL_LOGIN_MAX_PER_HOUR_PER_IDENTIFIER",
      20,
    ),
  };
}

export function signupLimits() {
  return {
    perIpPerHour: readIntEnv("SIGNUP_MAX_PER_HOUR_PER_IP", 20),
  };
}

export function otpSendLimits() {
  return {
    perIpPerHour: readIntEnv("OTP_SEND_MAX_PER_HOUR_PER_IP", 20),
  };
}

function consume(
  bucketKey: string,
  maxPerWindow: number,
  windowMs: number,
): boolean {
  const now = Date.now();
  let entry = counters.get(bucketKey);
  if (!entry || now - entry.windowStartMs >= windowMs) {
    entry = { count: 0, windowStartMs: now };
  }
  entry.count += 1;
  counters.set(bucketKey, entry);
  return entry.count <= maxPerWindow;
}

export function checkCredentialLoginByIp(clientIp: string): boolean {
  const { perIpPerHour } = credentialLoginLimits();
  return consume(`login:ip:${clientIp}`, perIpPerHour, MS_PER_HOUR);
}

export function checkCredentialLoginByIdentifier(identifier: string): boolean {
  const normalized = identifier.trim().toLowerCase();
  const { perIdentifierPerHour } = credentialLoginLimits();
  return consume(
    `login:id:${normalized}`,
    perIdentifierPerHour,
    MS_PER_HOUR,
  );
}

export function checkSignupByIp(clientIp: string): boolean {
  const { perIpPerHour } = signupLimits();
  return consume(`signup:ip:${clientIp}`, perIpPerHour, MS_PER_HOUR);
}

export function checkOtpSendByIp(clientIp: string): boolean {
  const { perIpPerHour } = otpSendLimits();
  return consume(`otp-send:ip:${clientIp}`, perIpPerHour, MS_PER_HOUR);
}

export function credentialRateLimitExceededMessage(): string {
  return "Too many attempts. Try again later.";
}