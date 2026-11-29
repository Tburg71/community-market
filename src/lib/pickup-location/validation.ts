import { z } from "zod";

import {
  PICKUP_DAYS_OF_WEEK,
  type PickupHoursWindow,
} from "@/lib/pickup-location/types";
import { isUsStateCode } from "@/lib/us-states";

const timeRegex = /^([01]\d|2[0-3]):[0-5]\d$/;

const pickupHoursWindowSchema = z.object({
  day_of_week: z.enum(PICKUP_DAYS_OF_WEEK),
  start_time: z.string().regex(timeRegex, "Use HH:MM 24-hour time"),
  end_time: z.string().regex(timeRegex, "Use HH:MM 24-hour time"),
});

function windowsHaveValidRanges(windows: PickupHoursWindow[]): boolean {
  for (const w of windows) {
    if (w.start_time >= w.end_time) return false;
  }
  return true;
}

const pickupLocationBodySchema = z.object({
  label: z.string().trim().max(120).optional().nullable(),
  streetAddress: z.string().trim().min(1, "Street address is required"),
  city: z.string().trim().min(1, "City is required"),
  state: z
    .string()
    .trim()
    .length(2, "Enter a 2-letter US state")
    .transform((s) => s.toUpperCase())
    .refine(isUsStateCode, "Enter a valid 2-letter US state code"),
  postalCode: z
    .string()
    .trim()
    .regex(/^\d{5}$/, "Enter a 5-digit ZIP code"),
  notes: z.string().trim().max(500).optional().nullable(),
  pickupHours: z
    .array(pickupHoursWindowSchema)
    .min(1, "Add at least one pickup window"),
});

export type PickupLocationBody = z.infer<typeof pickupLocationBodySchema>;

export const pickupLocationPatchSchema = pickupLocationBodySchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: "No fields to update",
  });

export function parsePickupLocationBody(data: unknown) {
  const parsed = pickupLocationBodySchema.safeParse(data);
  if (!parsed.success) {
    return { ok: false as const, error: parsed.error.flatten() };
  }
  const normalized = normalizePickupHours(parsed.data.pickupHours);
  if (!windowsHaveValidRanges(normalized)) {
    return {
      ok: false as const,
      error: {
        fieldErrors: {
          pickupHours: ["End time must be after start time for each window"],
        },
      },
    };
  }
  return {
    ok: true as const,
    value: {
      ...parsed.data,
      label: parsed.data.label?.length ? parsed.data.label : null,
      notes: parsed.data.notes?.length ? parsed.data.notes : null,
      pickupHours: normalized,
    },
  };
}

export function parsePickupLocationPatch(data: unknown) {
  const parsed = pickupLocationPatchSchema.safeParse(data);
  if (!parsed.success) {
    return { ok: false as const, error: parsed.error.flatten() };
  }
  let pickupHours: PickupHoursWindow[] | undefined;
  if (parsed.data.pickupHours !== undefined) {
    pickupHours = normalizePickupHours(parsed.data.pickupHours);
    if (pickupHours.length === 0) {
      return {
        ok: false as const,
        error: {
          fieldErrors: {
            pickupHours: ["Add at least one pickup window"],
          },
        },
      };
    }
    if (!windowsHaveValidRanges(pickupHours)) {
      return {
        ok: false as const,
        error: {
          fieldErrors: {
            pickupHours: ["End time must be after start time for each window"],
          },
        },
      };
    }
  }
  return {
    ok: true as const,
    value: {
      ...parsed.data,
      label:
        parsed.data.label === undefined
          ? undefined
          : parsed.data.label?.length
            ? parsed.data.label
            : null,
      notes:
        parsed.data.notes === undefined
          ? undefined
          : parsed.data.notes?.length
            ? parsed.data.notes
            : null,
      pickupHours,
    },
  };
}

function normalizePickupHours(
  windows: PickupHoursWindow[],
): PickupHoursWindow[] {
  return windows.map((w) => ({
    day_of_week: w.day_of_week,
    start_time: w.start_time,
    end_time: w.end_time,
  }));
}

export function parsePickupHoursJson(value: unknown): PickupHoursWindow[] | null {
  if (!Array.isArray(value)) return null;
  const parsed = z.array(pickupHoursWindowSchema).safeParse(value);
  if (!parsed.success) return null;
  return parsed.data;
}