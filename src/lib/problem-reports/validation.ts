import { z } from "zod";

import {
  PROBLEM_REPORT_DESCRIPTION_MAX_LENGTH,
  PROBLEM_REPORT_PAGE_URL_MAX_LENGTH,
  PROBLEM_REPORT_TITLE_MAX_LENGTH,
} from "@/lib/problem-reports/constants";

const titleSchema = z
  .string()
  .trim()
  .min(1, "Title is required.")
  .max(
    PROBLEM_REPORT_TITLE_MAX_LENGTH,
    `Title must be at most ${PROBLEM_REPORT_TITLE_MAX_LENGTH} characters.`,
  );

const descriptionSchema = z
  .string()
  .trim()
  .min(1, "Description is required. Include steps to reproduce.")
  .max(
    PROBLEM_REPORT_DESCRIPTION_MAX_LENGTH,
    `Description must be at most ${PROBLEM_REPORT_DESCRIPTION_MAX_LENGTH} characters.`,
  );

const pageUrlSchema = z
  .string()
  .trim()
  .max(
    PROBLEM_REPORT_PAGE_URL_MAX_LENGTH,
    `Page URL must be at most ${PROBLEM_REPORT_PAGE_URL_MAX_LENGTH} characters.`,
  )
  .optional()
  .nullable()
  .transform((value) => {
    if (value == null || value.length === 0) return null;
    return value;
  });

const screenshotMediaUploadIdSchema = z
  .string()
  .trim()
  .min(1, "Invalid screenshot upload id.")
  .optional()
  .nullable()
  .transform((value) => {
    if (value == null || value.length === 0) return null;
    return value;
  });

export const createProblemReportBodySchema = z.object({
  title: titleSchema,
  description: descriptionSchema,
  pageUrl: pageUrlSchema,
  screenshotMediaUploadId: screenshotMediaUploadIdSchema,
});

export type CreateProblemReportBody = z.infer<typeof createProblemReportBodySchema>;