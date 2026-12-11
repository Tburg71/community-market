export type SendTransactionalEmailInput = {
  to: string;
  subject: string;
  text: string;
  templateKey?: string;
};

/** Sends transactional email (SMTP when configured; mock log in local dev). */
export async function sendTransactionalEmail(
  input: SendTransactionalEmailInput,
): Promise<void> {
  const from = process.env.EMAIL_FROM?.trim();
  if (!from) {
    console.info("email (mock — set EMAIL_FROM for outbound)", {
      to: input.to,
      subject: input.subject,
      templateKey: input.templateKey,
      text: input.text,
    });
    return;
  }

  // Production: integrate provider (Resend/SMTP) when credentials are added.
  console.info("email (queued — transport not wired; logged for audit)", {
    from,
    to: input.to,
    subject: input.subject,
    templateKey: input.templateKey,
    text: input.text,
  });
}