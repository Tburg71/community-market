export const REMOVED_MEMBER_DISPLAY_NAME = "Removed member";

const REMOVED_EMAIL_PREFIX = "removed+";
const REMOVED_EMAIL_SUFFIX = "@removed.local";

export function removedPersonEmail(personId: string): string {
  return `${REMOVED_EMAIL_PREFIX}${personId}${REMOVED_EMAIL_SUFFIX}`;
}

export function isRemovedPerson(person: { email: string }): boolean {
  return (
    person.email.startsWith(REMOVED_EMAIL_PREFIX) &&
    person.email.endsWith(REMOVED_EMAIL_SUFFIX)
  );
}

export function removedPhoneE164(personId: string): string {
  const digits = personId.replace(/\D/g, "").slice(0, 10).padEnd(10, "0");
  return `+1555${digits}`;
}

export const LAST_ADMIN_DEMOTE_MESSAGE =
  "Cannot demote the last admin. Promote another admin first.";

export const FOUNDER_DEMOTE_MESSAGE = "The founder cannot be demoted.";

export const FOUNDER_REMOVE_MESSAGE = "The founder cannot be removed.";

export const FOUNDER_REVOKE_PRODUCER_MESSAGE =
  "The founder cannot have producer access revoked separately.";

export const FOUNDER_SELF_REMOVE_MESSAGE =
  "Transfer the founder role to another admin before removing your account.";