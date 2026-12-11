import { sendTransactionalEmail } from "@/lib/email/send-transactional";

export async function dispatchPersonRemovedEmail(input: {
  email: string;
  reason: string;
}): Promise<void> {
  await sendTransactionalEmail({
    to: input.email,
    subject: "Your community market account was removed",
    templateKey: "person_removed",
    text: `An administrator removed your account from the community market.\n\nReason: ${input.reason.trim()}\n\nIf you believe this was a mistake, contact the community founder.`,
  });
}

export async function dispatchProducerRevokedEmail(input: {
  email: string;
  reason: string;
}): Promise<void> {
  const reason = input.reason.trim();
  await sendTransactionalEmail({
    to: input.email,
    subject: "Your producer access was revoked",
    templateKey: "producer_revoked",
    text: `An administrator revoked your producer access on the community market. Your member account remains active; you can still browse and place orders as a buyer.\n\nReason: ${reason}\n\nOpen batches were cancelled, products paused, and in-flight sales activity was cleared per platform policy.\n\nIf you believe this was a mistake, contact the community founder.`,
  });
}

export async function dispatchFounderTransferEmails(input: {
  previousFounderEmail: string;
  newFounderEmail: string;
  reason: string;
}): Promise<void> {
  const reason = input.reason.trim();
  await sendTransactionalEmail({
    to: input.previousFounderEmail,
    subject: "Founder role transferred",
    templateKey: "founder_transfer_outgoing",
    text: `You transferred the founder role to another admin.\n\nReason: ${reason}\n\nYou remain an admin with full management access except SystemConfig editing.`,
  });
  await sendTransactionalEmail({
    to: input.newFounderEmail,
    subject: "You are now the community founder",
    templateKey: "founder_transfer_incoming",
    text: `The founder role was transferred to you.\n\nReason: ${reason}\n\nYou can now edit SystemConfig and manage the community's platform settings.`,
  });
}