import { BatchMode } from "@prisma/client";
import { z } from "zod";

import { PICKUP_DAYS_OF_WEEK } from "@/lib/pickup-location/types";

import {
  MULTI_BATCH_FREQUENCIES,
  countCalendarDaysInclusive,
} from "./multi-batch-dates";
import {
  CLOSE_TIME_PATTERNS,
  MTO_LISTING_CLOSE_PATTERNS,
  MTO_LEAD_TIME_REQUIRED_MESSAGE,
  MTO_PICKUP_DATE_FORBIDDEN_MESSAGE,
  MTO_LISTING_CLOSE_PATTERN_INVALID_MESSAGE,
  MTO_PICKUP_WINDOW_OVERRIDE_FORBIDDEN_MESSAGE,
  PICKUP_DERIVED_CLOSE_PATTERNS,
} from "./types";

const pickupWindowOverrideSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("arrange_directly") }),
  z.object({
    type: z.literal("window"),
    start_ts: z.string().datetime(),
    end_ts: z.string().datetime(),
  }),
]);

const ymdSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD for pickup date");

const batchCreateBodySchema = z
  .object({
    productId: z.string().trim().min(1),
    pickupLocationId: z.string().trim().min(1),
    mode: z.nativeEnum(BatchMode),
    productionQuantity: z.number().int().positive().optional().nullable(),
    pickupDate: ymdSchema.optional().nullable(),
    leadTimeDays: z.number().int().min(0).optional(),
    maxUnitsPerPickupDay: z.number().int().positive().optional().nullable(),
    maxPickupDaysAhead: z.number().int().positive().optional().nullable(),
    closePattern: z.enum(CLOSE_TIME_PATTERNS),
    closeAt: z.string().datetime().optional().nullable(),
    pickupWindowOverride: pickupWindowOverrideSchema.optional().nullable(),
    openAt: z.string().datetime().optional().nullable(),
    notes: z.string().max(2000).optional().nullable(),
    memberPicksHandoffDate: z.boolean().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.mode === "batch") {
      const case3 = data.memberPicksHandoffDate === true;
      if (!case3 && !data.pickupDate) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Pickup date is required for batch mode",
          path: ["pickupDate"],
        });
      }
      if (case3 && data.pickupDate) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message:
            "Pickup date is not set at creation when buyers choose pickup day at checkout.",
          path: ["pickupDate"],
        });
      }
      if (case3 && (data.productionQuantity == null || data.productionQuantity < 1)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "On-hand quantity is required for choose-date-at-checkout listings.",
          path: ["productionQuantity"],
        });
      }
      if (case3) {
        const listingPatterns = MTO_LISTING_CLOSE_PATTERNS as readonly string[];
        const pickupDerivedAlias =
          data.closePattern === "24h_before" ||
          data.closePattern === "12h_before";
        if (!listingPatterns.includes(data.closePattern) && !pickupDerivedAlias) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: MTO_LISTING_CLOSE_PATTERN_INVALID_MESSAGE,
            path: ["closePattern"],
          });
        }
      } else if (
        data.closePattern !== "24h_before" &&
        data.closePattern !== "12h_before" &&
        data.closePattern !== "explicit"
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Invalid close pattern for batch mode",
          path: ["closePattern"],
        });
      }
      if (data.leadTimeDays != null) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Lead time applies to made-to-order offerings only",
          path: ["leadTimeDays"],
        });
      }
      if (!case3 && data.maxUnitsPerPickupDay != null) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Max units per pickup day applies to made-to-order only",
          path: ["maxUnitsPerPickupDay"],
        });
      }
      if (!case3 && data.maxPickupDaysAhead != null) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Max pickup days ahead applies to made-to-order only",
          path: ["maxPickupDaysAhead"],
        });
      }
      if (case3 && data.leadTimeDays != null) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Lead time applies to made-to-order offerings only",
          path: ["leadTimeDays"],
        });
      }
    } else {
      if (data.memberPicksHandoffDate) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Member handoff date applies to ready-now batch listings only",
          path: ["memberPicksHandoffDate"],
        });
      }
      if (data.pickupDate) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: MTO_PICKUP_DATE_FORBIDDEN_MESSAGE,
          path: ["pickupDate"],
        });
      }
      if (data.leadTimeDays == null) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: MTO_LEAD_TIME_REQUIRED_MESSAGE,
          path: ["leadTimeDays"],
        });
      }
      const mtoClose = MTO_LISTING_CLOSE_PATTERNS as readonly string[];
      if (!mtoClose.includes(data.closePattern)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: MTO_LISTING_CLOSE_PATTERN_INVALID_MESSAGE,
          path: ["closePattern"],
        });
      }
      if (data.pickupWindowOverride) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: MTO_PICKUP_WINDOW_OVERRIDE_FORBIDDEN_MESSAGE,
          path: ["pickupWindowOverride"],
        });
      }
      if (data.productionQuantity != null) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message:
            "Made-to-order offerings use per-day caps; listing capacity is computed from the listing window.",
          path: ["productionQuantity"],
        });
      }
    }
  });

export type BatchCreateBody = z.infer<typeof batchCreateBodySchema>;

const batchPatchBodySchema = z
  .object({
    mode: z.nativeEnum(BatchMode).optional(),
    productionQuantity: z.number().int().positive().optional().nullable(),
    notes: z.string().max(2000).optional().nullable(),
    paused: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field is required",
  });

export type BatchPatchBody = z.infer<typeof batchPatchBodySchema>;

const wizardBatchBodySchema = z
  .object({
    productId: z.string().trim().min(1),
    pickupLocationId: z.string().trim().min(1),
    mode: z.nativeEnum(BatchMode),
    productionQuantity: z.number().int().positive().optional().nullable(),
    pickupDate: ymdSchema.optional().nullable(),
    leadTimeDays: z.number().int().min(0).optional(),
    maxUnitsPerPickupDay: z.number().int().positive().optional().nullable(),
    maxPickupDaysAhead: z.number().int().positive().optional().nullable(),
    closePattern: z.enum([
      ...PICKUP_DERIVED_CLOSE_PATTERNS.filter((p) => p !== "explicit"),
      ...MTO_LISTING_CLOSE_PATTERNS.filter((p) => p !== "explicit"),
    ] as [
      "24h_before",
      "12h_before",
      "7d_after_open",
      "30d_after_open",
      "60d_after_open",
      "90d_after_open",
    ]),
    closeAt: z.string().datetime().optional().nullable(),
  })
  .superRefine((data, ctx) => {
    if (data.mode === "batch") {
      if (!data.pickupDate) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Pickup date is required for batch mode",
          path: ["pickupDate"],
        });
      }
      if (
        data.closePattern !== "24h_before" &&
        data.closePattern !== "12h_before"
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Invalid close pattern for batch mode",
          path: ["closePattern"],
        });
      }
    } else {
      if (data.pickupDate) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: MTO_PICKUP_DATE_FORBIDDEN_MESSAGE,
          path: ["pickupDate"],
        });
      }
      if (data.leadTimeDays == null) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: MTO_LEAD_TIME_REQUIRED_MESSAGE,
          path: ["leadTimeDays"],
        });
      }
      const mtoWizard = ["7d_after_open", "30d_after_open", "60d_after_open", "90d_after_open"];
      if (!mtoWizard.includes(data.closePattern)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: MTO_LISTING_CLOSE_PATTERN_INVALID_MESSAGE,
          path: ["closePattern"],
        });
      }
    }
  });

export type WizardBatchBody = z.infer<typeof wizardBatchBodySchema>;

function validateModeQuantity(
  mode: BatchMode,
  productionQuantity: number | null | undefined,
): { ok: true } | { ok: false; fieldErrors: Record<string, string[]> } {
  if (mode === "batch") {
    if (productionQuantity == null || productionQuantity < 1) {
      return {
        ok: false,
        fieldErrors: {
          productionQuantity: ["Quantity is required for batch mode"],
        },
      };
    }
  } else if (productionQuantity != null && productionQuantity < 0) {
    return {
      ok: false,
      fieldErrors: {
        productionQuantity: ["Quantity must be zero or positive"],
      },
    };
  }
  return { ok: true };
}

export function parseBatchCreateBody(data: unknown) {
  const parsed = batchCreateBodySchema.safeParse(data);
  if (!parsed.success) {
    return { ok: false as const, error: parsed.error.flatten() };
  }
  const qtyCheck = validateModeQuantity(
    parsed.data.mode,
    parsed.data.productionQuantity,
  );
  if (!qtyCheck.ok) {
    return { ok: false as const, error: { fieldErrors: qtyCheck.fieldErrors } };
  }
  if (parsed.data.closePattern === "explicit" && !parsed.data.closeAt) {
    return {
      ok: false as const,
      error: {
        fieldErrors: { closeAt: ["Explicit close time is required"] },
      },
    };
  }
  return { ok: true as const, value: parsed.data };
}

export function parseBatchPatchBody(data: unknown) {
  const parsed = batchPatchBodySchema.safeParse(data);
  if (!parsed.success) {
    return { ok: false as const, error: parsed.error.flatten() };
  }
  if (parsed.data.mode != null && parsed.data.productionQuantity != null) {
    const qtyCheck = validateModeQuantity(
      parsed.data.mode,
      parsed.data.productionQuantity,
    );
    if (!qtyCheck.ok) {
      return {
        ok: false as const,
        error: { fieldErrors: qtyCheck.fieldErrors },
      };
    }
  }
  return { ok: true as const, value: parsed.data };
}

export function parseWizardBatchBody(data: unknown) {
  const parsed = wizardBatchBodySchema.safeParse(data);
  if (!parsed.success) {
    return { ok: false as const, error: parsed.error.flatten() };
  }
  const qtyCheck = validateModeQuantity(
    parsed.data.mode,
    parsed.data.productionQuantity,
  );
  if (!qtyCheck.ok) {
    return { ok: false as const, error: { fieldErrors: qtyCheck.fieldErrors } };
  }
  return { ok: true as const, value: parsed.data };
}

const multiBatchClosePatternSchema = z.enum([
  "24h_before",
  "12h_before",
  ...MTO_LISTING_CLOSE_PATTERNS,
]);

const multiBatchBodySchema = z
  .object({
    productId: z.string().trim().min(1),
    pickupLocationId: z.string().trim().min(1).optional(),
    mode: z.nativeEnum(BatchMode),
    productionQuantity: z.number().int().positive().optional().nullable(),
    fromDate: ymdSchema.optional(),
    toDate: ymdSchema.optional(),
    frequency: z.enum(MULTI_BATCH_FREQUENCIES).optional(),
    specificDays: z
      .array(z.enum(PICKUP_DAYS_OF_WEEK))
      .optional()
      .nullable(),
    closePattern: multiBatchClosePatternSchema,
    closeAt: z.string().datetime().optional().nullable(),
    openAt: z.string().datetime().optional().nullable(),
    previewOnly: z.boolean().optional(),
    capacitySharing: z.boolean().optional(),
    locationIds: z.array(z.string().trim().min(1)).optional(),
    leadTimeDays: z.number().int().min(0).optional(),
    maxUnitsPerPickupDay: z.number().int().positive().optional().nullable(),
    maxPickupDaysAhead: z.number().int().positive().optional().nullable(),
  })
  .superRefine((data, ctx) => {
    const sharing = data.capacitySharing === true;

    if (!sharing) {
      if (!data.pickupLocationId) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Pickup location is required",
          path: ["pickupLocationId"],
        });
      }
      if (data.mode === "made_to_order") {
        if (data.leadTimeDays == null) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: MTO_LEAD_TIME_REQUIRED_MESSAGE,
            path: ["leadTimeDays"],
          });
        }
        if (!data.fromDate || !data.toDate) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "Listing date range is required",
            path: ["fromDate"],
          });
        }
        if (data.productionQuantity != null) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message:
              "Made-to-order offerings use per-day caps, not production quantity.",
            path: ["productionQuantity"],
          });
        }
      } else if (!data.fromDate || !data.toDate || !data.frequency) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Date range is required",
          path: ["fromDate"],
        });
        return;
      }
      if (data.mode === "batch") {
        if (
          data.closePattern !== "24h_before" &&
          data.closePattern !== "12h_before"
        ) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "Invalid close pattern for batch mode",
            path: ["closePattern"],
          });
        }
      }
    } else {
      if (!data.locationIds || data.locationIds.length < 2) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Select at least two pickup locations for shared capacity",
          path: ["locationIds"],
        });
      }
      if (data.mode === "batch") {
        if (!data.fromDate || !data.toDate || !data.frequency) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "Date range is required",
            path: ["fromDate"],
          });
        }
        if (
          data.closePattern !== "24h_before" &&
          data.closePattern !== "12h_before"
        ) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "Invalid close pattern for batch mode",
            path: ["closePattern"],
          });
        }
      } else {
        if (data.leadTimeDays == null) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: MTO_LEAD_TIME_REQUIRED_MESSAGE,
            path: ["leadTimeDays"],
          });
        }
        const mtoClose = MTO_LISTING_CLOSE_PATTERNS as readonly string[];
        if (!mtoClose.includes(data.closePattern)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: MTO_LISTING_CLOSE_PATTERN_INVALID_MESSAGE,
            path: ["closePattern"],
          });
        }
        if (data.productionQuantity != null) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message:
              "Made-to-order roving groups use per-day caps, not production quantity.",
            path: ["productionQuantity"],
          });
        }
      }
    }

    if (data.fromDate && data.toDate) {
      if (data.toDate < data.fromDate) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "End date must be on or after start date",
          path: ["toDate"],
        });
      }
      const span = countCalendarDaysInclusive(data.fromDate, data.toDate);
      if (span > 14) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Date range cannot exceed 14 days",
          path: ["toDate"],
        });
      }
    }

    if (data.frequency === "specific_days") {
      if (!data.specificDays?.length) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Select at least one day",
          path: ["specificDays"],
        });
      }
    }
  });

export type MultiBatchBody = z.infer<typeof multiBatchBodySchema>;

export type RovingMultiBatchBody = MultiBatchBody & {
  capacitySharing: true;
  locationIds: string[];
};

export function isRovingMultiBatchBody(
  body: MultiBatchBody,
): body is RovingMultiBatchBody {
  return body.capacitySharing === true && Array.isArray(body.locationIds);
}

export function parseMultiBatchBody(data: unknown) {
  const parsed = multiBatchBodySchema.safeParse(data);
  if (!parsed.success) {
    return { ok: false as const, error: parsed.error.flatten() };
  }
  if (parsed.data.mode === "batch") {
    const qtyCheck = validateModeQuantity(
      parsed.data.mode,
      parsed.data.productionQuantity,
    );
    if (!qtyCheck.ok) {
      return { ok: false as const, error: { fieldErrors: qtyCheck.fieldErrors } };
    }
  }
  if (
    parsed.data.closePattern === "explicit" &&
    !parsed.data.closeAt &&
    parsed.data.capacitySharing &&
    parsed.data.mode === "made_to_order"
  ) {
    return {
      ok: false as const,
      error: {
        fieldErrors: { closeAt: ["Explicit close time is required"] },
      },
    };
  }
  return { ok: true as const, value: parsed.data };
}