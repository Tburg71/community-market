type SendTransactionalSmsInput = {
  to: string;
  body: string;
};

/**
 * Sends transactional SMS via Twilio when credentials are configured; logs in dev otherwise.
 */
export async function sendTransactionalSms(
  input: SendTransactionalSmsInput,
): Promise<void> {
  const accountSid = process.env.TWILIO_ACCOUNT_SID;
  const authToken = process.env.TWILIO_AUTH_TOKEN;
  const from = process.env.TWILIO_FROM_NUMBER;

  if (!accountSid || !authToken || !from) {
    console.info("transactional SMS (mock)", {
      to: input.to,
      body: input.body,
    });
    return;
  }

  const twilioModule = await import("twilio");
  const client = twilioModule.default(accountSid, authToken);
  await client.messages.create({
    to: input.to,
    from,
    body: input.body,
  });
}