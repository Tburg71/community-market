import { describe, expect, it } from "vitest";

import { checkOtpSendByIp, otpSendLimits } from "@/lib/auth/credential-rate-limits";

describe("OTP send per-IP limits", () => {
  it("allows up to otpSendLimits().perIpPerHour requests per IP per window", () => {
    const ip = `test-ip-${Date.now()}`;
    const { perIpPerHour } = otpSendLimits();
    for (let i = 0; i < perIpPerHour; i += 1) {
      expect(checkOtpSendByIp(ip)).toBe(true);
    }
    expect(checkOtpSendByIp(ip)).toBe(false);
  });
});