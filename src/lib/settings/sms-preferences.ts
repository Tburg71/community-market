import { z } from "zod";

import { prisma } from "@/lib/db";

export type SmsPreferencesDto = {
  /** Marketing opt-in: keyword alerts and product subscription SMS (§8.3). */
  keywordAlertsEnabled: boolean;
  productSubscriptionsEnabled: boolean;
  orderUpdatesEnabled: true;
  bidUpdatesEnabled: true;
  pickupRemindersEnabled: true;
  marketingFavoritesEnabled: false;
};

const patchSchema = z
  .object({
    keywordAlertsEnabled: z.boolean().optional(),
    productSubscriptionsEnabled: z.boolean().optional(),
  })
  .strict();

export function parseSmsPreferencesPatch(
  body: unknown,
):
  | { ok: true; value: z.infer<typeof patchSchema> }
  | { ok: false; error: z.ZodFormattedError<z.infer<typeof patchSchema>> } {
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.format() };
  }
  return { ok: true, value: parsed.data };
}

export async function getSmsPreferences(
  memberId: string,
): Promise<SmsPreferencesDto> {
  const person = await prisma.person.findUnique({
    where: { id: memberId },
    select: { smsOptIn: true },
  });
  const enabled = person?.smsOptIn !== false;
  return {
    keywordAlertsEnabled: enabled,
    productSubscriptionsEnabled: enabled,
    orderUpdatesEnabled: true,
    bidUpdatesEnabled: true,
    pickupRemindersEnabled: true,
    marketingFavoritesEnabled: false,
  };
}

export async function patchSmsPreferences(
  memberId: string,
  patch: z.infer<typeof patchSchema>,
): Promise<SmsPreferencesDto> {
  const marketingOn =
    patch.keywordAlertsEnabled === true ||
    patch.productSubscriptionsEnabled === true;
  const marketingOff =
    patch.keywordAlertsEnabled === false ||
    patch.productSubscriptionsEnabled === false;

  let smsOptIn: boolean | undefined;
  if (marketingOn && !marketingOff) {
    smsOptIn = true;
  } else if (marketingOff && !marketingOn) {
    smsOptIn = false;
  } else if (marketingOn && marketingOff) {
    smsOptIn = patch.keywordAlertsEnabled === true;
  }

  if (smsOptIn !== undefined) {
    await prisma.person.update({
      where: { id: memberId },
      data: { smsOptIn },
    });
  }

  return getSmsPreferences(memberId);
}