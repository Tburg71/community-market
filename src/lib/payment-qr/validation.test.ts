import { describe, expect, it } from "vitest";

import { createPaymentQrBodySchema } from "./validation";

describe("createPaymentQrBodySchema", () => {
  it("rejects handles over 100 characters (UC-SC-74)", () => {
    const parsed = createPaymentQrBodySchema.safeParse({
      mediaUploadId: "up_1",
      platform: "venmo",
      handle: "a".repeat(101),
    });
    expect(parsed.success).toBe(false);
  });

  it("rejects invalid platform (UC-SC-73)", () => {
    const parsed = createPaymentQrBodySchema.safeParse({
      mediaUploadId: "up_1",
      platform: "stripe",
    });
    expect(parsed.success).toBe(false);
  });

  it("accepts optional handle and trims whitespace", () => {
    const parsed = createPaymentQrBodySchema.safeParse({
      mediaUploadId: "up_1",
      platform: "venmo",
      handle: "  @rosasfarm  ",
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.handle).toBe("@rosasfarm");
    }
  });
});