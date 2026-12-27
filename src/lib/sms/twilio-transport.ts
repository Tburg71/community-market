import { reportServerError } from "@/lib/observability/report-server-error";

export type TwilioSendResult =
  | { ok: true; providerSid: string }
  | { ok: false; errorMessage: string };

function mockProviderSid(): string {
  return `SMmock_${crypto.randomUUID().replace(/-/g, "").slice(0, 24)}`;
}

/** Sends a single SMS via Twilio SDK, or mocks in dev when credentials are absent. */
export async function sendViaTwilio(input: {
  to: string;
  body: string;
  templateKey?: string;
}): Promise<TwilioSendResult> {
  const accountSid = process.env.TWILIO_ACCOUNT_SID;
  const authToken = process.env.TWILIO_AUTH_TOKEN;
  const from = process.env.TWILIO_FROM_NUMBER;

  if (!accountSid || !authToken || !from) {
    console.info("sms (twilio mock — A2P 10DLC not required locally)", {
      to: input.to,
      body: input.body,
      templateKey: input.templateKey,
    });
    return { ok: true, providerSid: mockProviderSid() };
  }

  try {
    const twilioModule = await import("twilio");
    const client = twilioModule.default(accountSid, authToken);
    const message = await client.messages.create({
      to: input.to,
      from,
      body: input.body,
    });
    const sid = message.sid?.trim();
    if (!sid) {
      return { ok: false, errorMessage: "Twilio returned no message sid" };
    }
    return { ok: true, providerSid: sid };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Twilio send failed";
    reportServerError(error, { subsystem: "sms", provider: "twilio" });
    console.error("sms twilio send failed", { error: message });
    return { ok: false, errorMessage: message };
  }
}