import { ProductGrouping, SizeUnit } from "@prisma/client";
import { z } from "zod";

const SIZE_UNITS = Object.values(SizeUnit) as [SizeUnit, ...SizeUnit[]];

const wizardProductBodySchema = z
  .object({
    name: z.string().trim().min(1, "Name is required").max(120),
    description: z.string().trim().max(2000).optional().nullable(),
    grouping: z.nativeEnum(ProductGrouping),
    sizeValue: z
      .number({ error: "Size is required" })
      .positive("Size must be greater than zero"),
    sizeUnit: z.enum(SIZE_UNITS),
    sizeUnitNote: z.string().trim().max(120).optional().nullable(),
    priceCents: z.number().int().nonnegative().optional().nullable(),
    acceptTrade: z.boolean().optional().default(false),
  })
  .superRefine((data, ctx) => {
    const hasPrice = data.priceCents != null && data.priceCents > 0;
    if (!hasPrice && !data.acceptTrade) {
      ctx.addIssue({
        code: "custom",
        message: "Enter a price or enable trade",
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
  });

export type WizardProductBody = z.infer<typeof wizardProductBodySchema>;

export function parseWizardProductBody(data: unknown) {
  const parsed = wizardProductBodySchema.safeParse(data);
  if (!parsed.success) {
    return { ok: false as const, error: parsed.error.flatten() };
  }
  return {
    ok: true as const,
    value: {
      ...parsed.data,
      description: parsed.data.description?.length
        ? parsed.data.description
        : null,
      sizeUnitNote: parsed.data.sizeUnitNote?.length
        ? parsed.data.sizeUnitNote
        : null,
      acceptTrade: parsed.data.acceptTrade ?? false,
    },
  };
}