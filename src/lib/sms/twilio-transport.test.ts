import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { sendViaTwilio } from "./twilio-transport";

describe("sendViaTwilio (mock path)", () => {
  const info = vi.spyOn(console, "info").mockImplementation(() => {});

  beforeEach(() => {
    info.mockClear();
    delete process.env.TWILIO_ACCOUNT_SID;
    delete process.env.TWILIO_AUTH_TOKEN;
    delete process.env.TWILIO_FROM_NUMBER;
  });

  afterEach(() => {
    info.mockRestore();
  });

  it("logs templateKey in mock mode for log grep", async () => {
    const result = await sendViaTwilio({
      to: "+15551234567",
      body: "test body",
      templateKey: "order_updated",
    });

    expect(result.ok).toBe(true);
    expect(info).toHaveBeenCalledWith(
      "sms (twilio mock — A2P 10DLC not required locally)",
      expect.objectContaining({
        to: "+15551234567",
        body: "test body",
        templateKey: "order_updated",
      }),
    );
  });
});