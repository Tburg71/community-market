import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/email/send-transactional", () => ({
  sendTransactionalEmail: vi.fn(),
}));

vi.mock("@/lib/sms/producer-application-notifications", () => ({
  dispatchProducerApplicationApprovedNotification: vi.fn(),
  dispatchProducerApplicationDeniedNotification: vi.fn(),
}));

vi.mock("@/lib/sms/app-base-url", () => ({
  resolveAppBaseUrl: () => "https://example.test",
}));

import { sendTransactionalEmail } from "@/lib/email/send-transactional";
import {
  dispatchProducerApplicationDeniedEmail,
} from "@/lib/email/producer-application-notifications";

describe("dispatchProducerApplicationDeniedEmail", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    process.env.FOUNDER_EMAIL = "founder@example.test";
  });

  it("includes denial reason and appeal paths", async () => {
    await dispatchProducerApplicationDeniedEmail({
      applicantId: "p1",
      email: "member@example.test",
      reason: "Incomplete note",
    });

    expect(sendTransactionalEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: "member@example.test",
        text: expect.stringContaining("Incomplete note"),
      }),
    );
    const call = vi.mocked(sendTransactionalEmail).mock.calls[0]?.[0];
    expect(call?.text).toContain("founder@example.test");
    expect(call?.text).toContain("https://example.test/feedback");
  });
});