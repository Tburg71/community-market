import { ProductGrouping, SizeUnit } from "@prisma/client";
import { z } from "zod";

const SIZE_UNITS = Object.values(SizeUnit) as [SizeUnit, ...SizeUnit[]];
const US_ZIP = /^\d{5}$/;

const sizeFields = {
  sizeValue: z
    .number({ error: "Size is required" })
    .positive("Size must be greater than zero"),
  sizeUnit: z.enum(SIZE_UNITS),
  sizeUnitNote: z.string().trim().max(120).optional().nullable(),
};

const channelFields = z.object({
  priceCents: z.number().int().nonnegative().optional().nullable(),
  acceptTrade: z.boolean().optional().default(false),
  auctionEnabled: z.boolean().optional().default(false),
});

function refineChannels(
  data: {
    priceCents?: number | null;
    acceptTrade?: boolean;
    auctionEnabled?: boolean;
    sizeUnit: SizeUnit;
    sizeUnitNote?: string | null;
  },
  ctx: z.RefinementCtx,
) {
  const hasBuyNow = data.priceCents != null && data.priceCents > 0;
  const trade = data.acceptTrade ?? false;
  const auction = data.auctionEnabled ?? false;
  if (!hasBuyNow && !trade && !auction) {
    ctx.addIssue({
      code: "custom",
      message: "Enable a price, trade, and/or auction",
      path: ["priceCents"],
    });
  }
  if (data.sizeUnit === "other" && !data.sizeUnitNote?.trim()) {
    ctx.addIssue({
      code: "custom",
      message: "Describe the unit when using Other",
      path: ["sizeUnitNote"],
    });
  }
}

export const wizardProductBodySchema = z
  .object({
    name: z.string().trim().min(1, "Name is required").max(120),
    description: z.string().trim().max(2000).optional().nullable(),
    grouping: z.nativeEnum(ProductGrouping),
    ...sizeFields,
    ...channelFields.shape,
  })
  .superRefine(refineChannels);

export type WizardProductBody = z.infer<typeof wizardProductBodySchema>;

export const productCreateBodySchema = wizardProductBodySchema.extend({
  /** When true, product is listed as active and keyword alerts may fire. Default draft. */
  publish: z.boolean().optional().default(false),
  defaultBatchQuantity: z
    .number()
    .int()
    .positive()
    .optional()
    .nullable(),
  deliveryAvailable: z.boolean().optional(),
  deliveryRadiusZipsOverride: z
    .array(z.string().regex(US_ZIP, "ZIP must be 5 digits"))
    .max(200)
    .optional()
    .nullable(),
  deliveryFeeCentsOverride: z.number().int().nonnegative().optional().nullable(),
  mediaUploadIds: z.array(z.string().min(1)).max(20).optional(),
});

export type ProductCreateBody = z.infer<typeof productCreateBodySchema>;

export const productPatchBodySchema = z
  .object({
    name: z.string().trim().min(1).max(120).optional(),
    description: z.string().trim().max(2000).optional().nullable(),
    grouping: z.nativeEnum(ProductGrouping).optional(),
    sizeValue: sizeFields.sizeValue.optional(),
    sizeUnit: sizeFields.sizeUnit.optional(),
    sizeUnitNote: sizeFields.sizeUnitNote,
    priceCents: z.number().int().nonnegative().optional().nullable(),
    acceptTrade: z.boolean().optional(),
    auctionEnabled: z.boolean().optional(),
    publish: z.boolean().optional(),
    status: z.enum(["active", "paused"]).optional(),
    defaultBatchQuantity: z
      .number()
      .int()
      .positive()
      .optional()
      .nullable(),
    deliveryAvailable: z.boolean().optional(),
    deliveryRadiusZipsOverride: z
      .array(z.string().regex(US_ZIP, "ZIP must be 5 digits"))
      .max(200)
      .optional()
      .nullable(),
    deliveryFeeCentsOverride: z.number().int().nonnegative().optional().nullable(),
    mediaUploadIds: z.array(z.string().min(1)).max(20).optional(),
  })
  .superRefine((data, ctx) => {
    if (
      data.sizeUnit === "other" &&
      data.sizeUnitNote !== undefined &&
      !data.sizeUnitNote?.trim()
    ) {
      ctx.addIssue({
        code: "custom",
        message: "Describe the unit when using Other",
        path: ["sizeUnitNote"],
      });
    }
    const channelTouched =
      data.priceCents !== undefined ||
      data.acceptTrade !== undefined ||
      data.auctionEnabled !== undefined;
    if (channelTouched) {
      const hasBuyNow =
        data.priceCents !== undefined &&
        data.priceCents != null &&
        data.priceCents > 0;
      const trade = data.acceptTrade ?? false;
      const auction = data.auctionEnabled ?? false;
      if (!hasBuyNow && !trade && !auction) {
        ctx.addIssue({
          code: "custom",
          message: "At least one channel must stay enabled",
          path: ["priceCents"],
        });
      }
    }
  });

export type ProductPatchBody = z.infer<typeof productPatchBodySchema>;

function normalizeNullableStrings<T extends { description?: string | null; sizeUnitNote?: string | null }>(
  value: T,
): T {
  return {
    ...value,
    description: value.description?.length ? value.description : null,
    sizeUnitNote: value.sizeUnitNote?.length ? value.sizeUnitNote : null,
  };
}

export function parseWizardProductBody(data: unknown) {
  const parsed = wizardProductBodySchema.safeParse(data);
  if (!parsed.success) {
    return { ok: false as const, error: parsed.error.flatten() };
  }
  return {
    ok: true as const,
    value: {
      ...normalizeNullableStrings(parsed.data),
      acceptTrade: parsed.data.acceptTrade ?? false,
      auctionEnabled: parsed.data.auctionEnabled ?? false,
    },
  };
}

export function parseProductCreateBody(data: unknown) {
  const parsed = productCreateBodySchema.safeParse(data);
  if (!parsed.success) {
    return { ok: false as const, error: parsed.error.flatten() };
  }
  return {
    ok: true as const,
    value: {
      ...normalizeNullableStrings(parsed.data),
      acceptTrade: parsed.data.acceptTrade ?? false,
      auctionEnabled: parsed.data.auctionEnabled ?? false,
      mediaUploadIds: parsed.data.mediaUploadIds ?? [],
      publish: parsed.data.publish ?? false,
    },
  };
}

export type ProductChannelPublishInput = {
  priceCents: number | null;
  acceptTrade: boolean;
  auctionEnabled: boolean;
  sizeUnit: SizeUnit;
  sizeUnitNote: string | null;
};

/** Same channel/size rules as create; used when publishing a draft. */
export function validateProductPublishable(
  data: ProductChannelPublishInput,
): { ok: true } | { ok: false; error: string } {
  const hasBuyNow = data.priceCents != null && data.priceCents > 0;
  if (!hasBuyNow && !data.acceptTrade && !data.auctionEnabled) {
    return { ok: false, error: "Enable a price, trade, and/or auction" };
  }
  if (data.sizeUnit === "other" && !data.sizeUnitNote?.trim()) {
    return {
      ok: false,
      error: "Describe the unit when using Other",
    };
  }
  return { ok: true };
}

export function parseProductPatchBody(data: unknown) {
  const parsed = productPatchBodySchema.safeParse(data);
  if (!parsed.success) {
    return { ok: false as const, error: parsed.error.flatten() };
  }
  return { ok: true as const, value: parsed.data };
}