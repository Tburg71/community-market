import {
  FoodFulfillmentKind,
  ProductGrouping,
  SizeUnit,
} from "@prisma/client";
import { z } from "zod";

import { foodFulfillmentKindForGrouping } from "@/lib/product/food-fulfillment-kind";

const SIZE_UNITS = Object.values(SizeUnit) as [SizeUnit, ...SizeUnit[]];
const US_ZIP = /^\d{5}$/;

const foodFulfillmentKindField = z
  .nativeEnum(FoodFulfillmentKind)
  .optional()
  .nullable();

function refineFoodFulfillmentKind(
  data: {
    grouping: ProductGrouping;
    foodFulfillmentKind?: FoodFulfillmentKind | null;
  },
  ctx: z.RefinementCtx,
) {
  const check = foodFulfillmentKindForGrouping({
    grouping: data.grouping,
    foodFulfillmentKind: data.foodFulfillmentKind,
  });
  if (!check.ok) {
    ctx.addIssue({
      code: "custom",
      message: check.error,
      path: [check.field],
    });
  }
}

const sizeValueSchema = z
  .number({ error: "Size is required" })
  .refine((value) => !Number.isNaN(value), { message: "Size is required" })
  .positive("Size must be greater than zero");

const draftSizeValueSchema = z.preprocess((value) => {
  if (value === undefined || value === null || value === "") {
    return undefined;
  }
  if (typeof value === "number") {
    return value;
  }
  return Number.parseFloat(String(value));
}, sizeValueSchema.optional());

const sizeFields = {
  sizeValue: sizeValueSchema,
  sizeUnit: z.enum(SIZE_UNITS),
  sizeUnitNote: z.string().trim().max(120).optional().nullable(),
};

const draftSizeFields = {
  sizeValue: draftSizeValueSchema,
  sizeUnit: z.enum(SIZE_UNITS).optional().default("lb"),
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
    foodFulfillmentKind: foodFulfillmentKindField,
    ...sizeFields,
    ...channelFields.shape,
  })
  .superRefine(refineChannels)
  .superRefine(refineFoodFulfillmentKind);

export type WizardProductBody = z.infer<typeof wizardProductBodySchema>;

const productCreateExtras = {
  publish: z.boolean().optional().default(false),
  status: z.literal("paused").optional(),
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
};

export const productPublishCreateBodySchema = wizardProductBodySchema.extend(
  productCreateExtras,
);

const productDraftCreateBodySchema = z
  .object({
    name: z.string().trim().min(1, "Name is required").max(120),
    description: z.string().trim().max(2000).optional().nullable(),
    grouping: z.nativeEnum(ProductGrouping).optional().default("food"),
    foodFulfillmentKind: foodFulfillmentKindField,
    ...draftSizeFields,
    ...channelFields.shape,
    ...productCreateExtras,
  })
  .superRefine((data, ctx) => {
    if (data.sizeUnit === "other" && data.sizeUnitNote?.trim() === "") {
      ctx.addIssue({
        code: "custom",
        message: "Describe the unit when using Other",
        path: ["sizeUnitNote"],
      });
    }
  })
  .superRefine(refineFoodFulfillmentKind);

export const productCreateBodySchema = productPublishCreateBodySchema;

export type ProductCreateBody = z.infer<typeof productPublishCreateBodySchema> & {
  publish: boolean;
  sizeValue: number;
  sizeUnit: SizeUnit;
  foodFulfillmentKind?: FoodFulfillmentKind | null;
  initialStatus?: "paused";
};

export const productPatchBodySchema = z
  .object({
    name: z.string().trim().min(1).max(120).optional(),
    description: z.string().trim().max(2000).optional().nullable(),
    grouping: z.nativeEnum(ProductGrouping).optional(),
    foodFulfillmentKind: foodFulfillmentKindField,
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
    if (data.grouping !== undefined) {
      refineFoodFulfillmentKind(
        {
          grouping: data.grouping,
          foodFulfillmentKind: data.foodFulfillmentKind,
        },
        ctx,
      );
    } else if (data.foodFulfillmentKind != null) {
      refineFoodFulfillmentKind(
        {
          grouping: "food",
          foodFulfillmentKind: data.foodFulfillmentKind,
        },
        ctx,
      );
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

export function isProductPublishIntent(data: unknown): boolean {
  return (
    typeof data === "object" &&
    data !== null &&
    (data as { publish?: boolean }).publish === true
  );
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

function normalizeProductCreateValue(
  data: z.infer<typeof productPublishCreateBodySchema> | z.infer<typeof productDraftCreateBodySchema>,
  publish: boolean,
): ProductCreateBody {
  const sizeValue =
    "sizeValue" in data && data.sizeValue !== undefined ? data.sizeValue : 1;
  const sizeUnit = data.sizeUnit ?? "lb";
  return {
    ...normalizeNullableStrings(data),
    name: data.name,
    grouping: data.grouping ?? "food",
    sizeValue,
    sizeUnit,
    priceCents: data.priceCents,
    acceptTrade: data.acceptTrade ?? false,
    auctionEnabled: data.auctionEnabled ?? false,
    mediaUploadIds: data.mediaUploadIds ?? [],
    publish,
    defaultBatchQuantity: data.defaultBatchQuantity ?? null,
    deliveryAvailable: data.deliveryAvailable,
    deliveryRadiusZipsOverride: data.deliveryRadiusZipsOverride,
    deliveryFeeCentsOverride: data.deliveryFeeCentsOverride,
    foodFulfillmentKind:
      "foodFulfillmentKind" in data ? (data.foodFulfillmentKind ?? null) : null,
  };
}

export function parseProductCreateBody(data: unknown) {
  const publish = isProductPublishIntent(data);
  const wantsPaused =
    typeof data === "object" &&
    data !== null &&
    (data as { status?: string }).status === "paused";
  if (!publish && wantsPaused) {
    const parsed = productDraftCreateBodySchema.safeParse(data);
    if (!parsed.success) {
      return { ok: false as const, error: parsed.error.flatten() };
    }
    return {
      ok: true as const,
      value: {
        ...normalizeProductCreateValue(parsed.data, false),
        initialStatus: "paused" as const,
      },
    };
  }
  const schema = publish
    ? productPublishCreateBodySchema
    : productDraftCreateBodySchema;
  const parsed = schema.safeParse(data);
  if (!parsed.success) {
    return { ok: false as const, error: parsed.error.flatten() };
  }
  return {
    ok: true as const,
    value: normalizeProductCreateValue(parsed.data, publish),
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