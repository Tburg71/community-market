import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/email/send-transactional", () => ({
  sendTransactionalEmail: vi.fn(),
}));

import { sendTransactionalEmail } from "@/lib/email/send-transactional";

import { dispatchFounderTransferEmails } from "./user-management-notifications";

describe("dispatchFounderTransferEmails", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("sends two emails", async () => {
    await dispatchFounderTransferEmails({
      previousFounderEmail: "old@example.com",
      newFounderEmail: "new@example.com",
      reason: "Handoff",
    });
    expect(sendTransactionalEmail).toHaveBeenCalledTimes(2);
  });
});