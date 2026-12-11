import { FEEDBACK_EDIT_WINDOW_MS } from "@/lib/feedback/constants";

export function isWithinFeedbackEditWindow(
  createdAt: Date,
  now: Date = new Date(),
): boolean {
  return now.getTime() - createdAt.getTime() <= FEEDBACK_EDIT_WINDOW_MS;
}

export function memberCanEditOrDeleteFeedback(input: {
  status: string;
  createdAt: Date;
  personId: string;
  memberId: string;
  now?: Date;
}): boolean {
  if (input.personId !== input.memberId) return false;
  if (input.status !== "open") return false;
  return isWithinFeedbackEditWindow(input.createdAt, input.now);
}