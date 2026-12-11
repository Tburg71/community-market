export const OTP_SMS_TEMPLATE_KEY = "otp_verification";

export const OTP_SEND_OK_MESSAGE =
  "If this number can receive verification codes, we sent one.";

export const OTP_VERIFY_INVALID_MESSAGE =
  "Invalid or expired verification code.";

export const OTP_SEND_RATE_LIMIT_MESSAGE =
  "Too many verification requests. Try again in an hour.";

export const OTP_VERIFY_ATTEMPT_LIMIT_MESSAGE =
  "Too many attempts. Request a new code.";

export const OTP_CHALLENGE_TTL_MS = 15 * 60 * 1000;