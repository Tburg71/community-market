import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/email/send-transactional", () => ({
  sendTransactionalEmail: vi.fn(),
}));

import { sendTransactionalEmail } from "@/lib/email/send-transactional";

import {
  dispatchFounderTransferEmails,
  dispatchProducerRevokedEmail,
} from "./user-management-notifications";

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

describe("dispatchProducerRevokedEmail", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("sends producer revoked notice", async () => {
    await dispatchProducerRevokedEmail({
      email: "prod@example.com",
      reason: "Listings policy",
    });
    expect(sendTransactionalEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: "prod@example.com",
        templateKey: "producer_revoked",
      }),
    );
  });
});