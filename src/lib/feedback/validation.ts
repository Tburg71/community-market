import { z } from "zod";

import {
  FEEDBACK_DESCRIPTION_MAX_LENGTH,
  FEEDBACK_TITLE_MAX_LENGTH,
} from "@/lib/feedback/constants";

const titleSchema = z
  .string()
  .trim()
  .min(1, "Title is required.")
  .max(
    FEEDBACK_TITLE_MAX_LENGTH,
    `Title must be at most ${FEEDBACK_TITLE_MAX_LENGTH} characters.`,
  );

const descriptionSchema = z
  .string()
  .trim()
  .max(
    FEEDBACK_DESCRIPTION_MAX_LENGTH,
    `Description must be at most ${FEEDBACK_DESCRIPTION_MAX_LENGTH} characters.`,
  )
  .optional()
  .nullable()
  .transform((value) => {
    if (value == null || value.length === 0) return null;
    return value;
  });

export const createFeedbackBodySchema = z.object({
  title: titleSchema,
  description: descriptionSchema,
});

export const patchFeedbackBodySchema = z.object({
  title: titleSchema.optional(),
  description: descriptionSchema,
});

export type CreateFeedbackBody = z.infer<typeof createFeedbackBodySchema>;
export type PatchFeedbackBody = z.infer<typeof patchFeedbackBodySchema>;