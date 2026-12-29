import { describe, expect, it } from "vitest";

import {
  OTP_SEND_RATE_LIMIT_MESSAGE,
  OTP_VERIFY_ATTEMPT_LIMIT_MESSAGE,
} from "@/lib/auth/otp/constants";
import { FEEDBACK_VOTE_RATE_LIMIT_MESSAGE } from "@/lib/feedback/constants";
import { isOtpSendRateLimited } from "@/lib/auth/otp/rate-limits";

/**
 * T9.4 — documents expected anti-gaming responses (UC-SC-106–108).
 * Behavioral coverage lives in otp.test.ts, feedback/service.test.ts,
 * confirm-order-receipt.test.ts, and order-detail-view.test.tsx.
 */
describe("T9.4 anti-gaming constraint messages", () => {
  it("UC-SC-106: OTP send rate limit copy", () => {
    expect(OTP_SEND_RATE_LIMIT_MESSAGE).toBe(
      "Too many verification requests. Try again in an hour.",
    );
    expect(isOtpSendRateLimited(5, 5)).toBe(true);
    expect(isOtpSendRateLimited(4, 5)).toBe(false);
  });

  it("UC-SC-107: OTP verification attempt limit copy", () => {
    expect(OTP_VERIFY_ATTEMPT_LIMIT_MESSAGE).toBe(
      "Too many attempts. Request a new code.",
    );
  });

  it("UC-SC-108: feedback vote daily limit copy", () => {
    expect(FEEDBACK_VOTE_RATE_LIMIT_MESSAGE).toBe(
      "You've reached your daily limit of 20 votes. Try again tomorrow.",
    );
  });
});