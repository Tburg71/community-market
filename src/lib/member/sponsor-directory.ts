import type { ProductGrouping } from "@prisma/client";

import { isRemovedPerson } from "@/lib/admin/user-management/constants";
import { prisma } from "@/lib/db";
import { isProducerSponsorVisible } from "@/lib/producer/sponsor-visibility";

function logoUrlFromUpload(
  upload: { processedUrl: string | null; sourceUrl: string | null } | null,
): string | null {
  if (!upload) return null;
  return upload.processedUrl ?? upload.sourceUrl ?? null;
}

export type SponsorDirectoryEntry = {
  slug: string;
  displayName: string;
  tagline: string | null;
  groupings: ProductGrouping[];
  logoUrl: string | null;
};

export async function loadSponsorDirectory(
  now: Date = new Date(),
): Promise<SponsorDirectoryEntry[]> {
  const producers = await prisma.person.findMany({
    where: {
      roles: { some: { role: "producer" } },
      producerProfile: { isNot: null },
      producerPlan: {
        OR: [
          { sponsorThrough: { gt: now } },
          { tier: "paid", paidThrough: { gt: now } },
        ],
      },
    },
    orderBy: { displayName: "asc" },
    select: {
      email: true,
      displayName: true,
      producerProfile: {
        select: {
          slug: true,
          tagline: true,
          logoMediaUpload: {
            select: { processedUrl: true, sourceUrl: true },
          },
        },
      },
      producerPlan: {
        select: {
          tier: true,
          paidThrough: true,
          sponsorThrough: true,
        },
      },
      products: {
        where: { status: "active" },
        select: { grouping: true },
        distinct: ["grouping"],
      },
    },
  });

  const entries: SponsorDirectoryEntry[] = [];

  for (const person of producers) {
    if (isRemovedPerson(person)) continue;
    const profile = person.producerProfile;
    const plan = person.producerPlan;
    if (!profile || !plan) continue;
    if (!isProducerSponsorVisible(plan, now)) continue;

    const groupings = [...person.products.map((p) => p.grouping)].sort();
    entries.push({
      slug: profile.slug,
      displayName: person.displayName,
      tagline: profile.tagline,
      groupings,
      logoUrl: logoUrlFromUpload(profile.logoMediaUpload),
    });
  }

  return entries;
}