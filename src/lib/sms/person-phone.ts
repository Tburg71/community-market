import { prisma } from "@/lib/db";

export async function loadTransactionalSmsTarget(
  personId: string,
): Promise<{ personId: string; phone: string } | null> {
  const row = await prisma.person.findUnique({
    where: { id: personId },
    select: { phoneE164: true },
  });
  const phone = row?.phoneE164?.trim();
  if (!phone) return null;
  return { personId, phone };
}

export async function loadMarketingSmsTarget(
  personId: string,
): Promise<{ personId: string; phone: string } | null> {
  const row = await prisma.person.findUnique({
    where: { id: personId },
    select: { phoneE164: true, smsOptIn: true },
  });
  const phone = row?.phoneE164?.trim();
  if (!phone || row?.smsOptIn === false) return null;
  return { personId, phone };
}