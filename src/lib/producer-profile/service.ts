import type { Prisma } from "@prisma/client";

import { prisma } from "@/lib/db";
import {
  normalizeProducerSlug,
  suggestSlugFromDisplayName,
} from "@/lib/producer-profile/slug";
import {
  serializeProducerProfileSettings,
  serializePublicProducerProfile,
} from "@/lib/producer-profile/serialize";
import type { ProducerProfileSettingsDto, ProducerPublicProfileDto } from "@/lib/producer-profile/serialize";

const profileInclude = {
  logoMediaUpload: true,
  profileVideoUpload: true,
} satisfies Prisma.ProducerProfileInclude;

export class ProducerProfileError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function assertSlugAvailable(
  slug: string,
  ownerId: string,
  tx: Prisma.TransactionClient,
): Promise<void> {
  const taken = await tx.producerProfile.findFirst({
    where: { slug, personId: { not: ownerId } },
    select: { personId: true },
  });
  if (taken) {
    throw new ProducerProfileError("Slug is already taken", 422);
  }

  const redirect = await tx.producerProfileSlugRedirect.findUnique({
    where: { slug },
    select: { personId: true },
  });
  if (redirect && redirect.personId !== ownerId) {
    throw new ProducerProfileError("Slug is already taken", 422);
  }
}

async function assertMediaUpload(
  uploadId: string,
  producerId: string,
  kind: "producer_logo" | "producer_profile_video",
): Promise<void> {
  const upload = await prisma.mediaUpload.findFirst({
    where: { id: uploadId, personId: producerId, kind, status: "ready" },
  });
  if (!upload) {
    throw new ProducerProfileError("Media upload is not ready", 422);
  }
}

export async function getOrCreateProducerProfileSettings(
  producerId: string,
): Promise<ProducerProfileSettingsDto> {
  const person = await prisma.person.findUnique({
    where: { id: producerId },
    select: { displayName: true },
  });
  if (!person) {
    throw new ProducerProfileError("Producer not found", 404);
  }

  let profile = await prisma.producerProfile.findUnique({
    where: { personId: producerId },
    include: profileInclude,
  });

  if (!profile) {
    const baseSlug = suggestSlugFromDisplayName(person.displayName);
    let slug = baseSlug;
    let suffix = 2;
    while (
      (await prisma.producerProfile.findUnique({ where: { slug } })) ||
      (await prisma.producerProfileSlugRedirect.findUnique({ where: { slug } }))
    ) {
      slug = `${baseSlug}-${suffix}`;
      suffix += 1;
    }
    profile = await prisma.producerProfile.create({
      data: {
        personId: producerId,
        slug,
      },
      include: profileInclude,
    });
  }

  return serializeProducerProfileSettings({
    person,
    profile,
    suggestedSlug: suggestSlugFromDisplayName(person.displayName),
  });
}

export type ProducerProfilePatch = {
  slug?: string;
  tagline?: string | null;
  logoMediaUploadId?: string | null;
  profileVideoMediaUploadId?: string | null;
};

export async function updateProducerProfile(
  producerId: string,
  patch: ProducerProfilePatch,
): Promise<ProducerProfileSettingsDto> {
  const person = await prisma.person.findUnique({
    where: { id: producerId },
    select: { displayName: true },
  });
  if (!person) {
    throw new ProducerProfileError("Producer not found", 404);
  }

  if (patch.logoMediaUploadId) {
    await assertMediaUpload(patch.logoMediaUploadId, producerId, "producer_logo");
  }
  if (patch.profileVideoMediaUploadId) {
    await assertMediaUpload(
      patch.profileVideoMediaUploadId,
      producerId,
      "producer_profile_video",
    );
  }

  const profile = await prisma.$transaction(async (tx) => {
    const existing = await tx.producerProfile.findUnique({
      where: { personId: producerId },
      include: profileInclude,
    });

    if (!existing) {
      const slug =
        patch.slug ?? suggestSlugFromDisplayName(person.displayName);
      await assertSlugAvailable(slug, producerId, tx);
      return tx.producerProfile.create({
        data: {
          personId: producerId,
          slug,
          tagline: patch.tagline ?? null,
          logoMediaUploadId: patch.logoMediaUploadId ?? null,
          profileVideoMediaUploadId: patch.profileVideoMediaUploadId ?? null,
        },
        include: profileInclude,
      });
    }

    const nextSlug =
      patch.slug !== undefined
        ? normalizeProducerSlug(patch.slug)
        : existing.slug;

    if (nextSlug !== existing.slug) {
      await assertSlugAvailable(nextSlug, producerId, tx);
      await tx.producerProfileSlugRedirect.upsert({
        where: { slug: existing.slug },
        create: { slug: existing.slug, personId: producerId },
        update: { personId: producerId },
      });
    }

    return tx.producerProfile.update({
      where: { personId: producerId },
      data: {
        ...(patch.slug !== undefined ? { slug: nextSlug } : {}),
        ...(patch.tagline !== undefined ? { tagline: patch.tagline } : {}),
        ...(patch.logoMediaUploadId !== undefined
          ? { logoMediaUploadId: patch.logoMediaUploadId }
          : {}),
        ...(patch.profileVideoMediaUploadId !== undefined
          ? { profileVideoMediaUploadId: patch.profileVideoMediaUploadId }
          : {}),
      },
      include: profileInclude,
    });
  });

  return serializeProducerProfileSettings({
    person,
    profile,
    suggestedSlug: suggestSlugFromDisplayName(person.displayName),
  });
}

export async function resolveProducerSlug(slug: string): Promise<
  | { kind: "profile"; personId: string; canonicalSlug: string }
  | { kind: "redirect"; personId: string; canonicalSlug: string }
  | null
> {
  const normalized = normalizeProducerSlug(slug);
  const profile = await prisma.producerProfile.findUnique({
    where: { slug: normalized },
    select: { personId: true, slug: true },
  });
  if (profile) {
    return {
      kind: "profile",
      personId: profile.personId,
      canonicalSlug: profile.slug,
    };
  }

  const redirect = await prisma.producerProfileSlugRedirect.findUnique({
    where: { slug: normalized },
    select: { personId: true },
  });
  if (!redirect) {
    return null;
  }

  const current = await prisma.producerProfile.findUnique({
    where: { personId: redirect.personId },
    select: { slug: true },
  });
  if (!current) {
    return null;
  }

  return {
    kind: "redirect",
    personId: redirect.personId,
    canonicalSlug: current.slug,
  };
}

export async function loadPublicProducerProfile(
  slug: string,
  memberPostalCode: string | null,
): Promise<
  | { profile: ProducerPublicProfileDto; redirectTo: string | null }
  | null
> {
  const resolved = await resolveProducerSlug(slug);
  if (!resolved) {
    return null;
  }

  const person = await prisma.person.findUnique({
    where: { id: resolved.personId },
    select: {
      id: true,
      displayName: true,
      trustBadgeTier: true,
      producerProfile: { include: profileInclude },
      producerDeliveryConfig: true,
    },
  });

  if (!person?.producerProfile) {
    return null;
  }

  const products = await prisma.product.findMany({
    where: { producerId: person.id, status: "active" },
    include: {
      channels: true,
      media: { orderBy: { position: "asc" } },
      batches: {
        where: {
          status: { in: ["open", "scheduled"] },
          paused: false,
        },
        include: { pickupLocation: true },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  const orderCounts = await Promise.all(
    products.map((product) =>
      prisma.orderItem.count({
        where: {
          productId: product.id,
          order: { status: { not: "cancelled" } },
        },
      }),
    ),
  );

  const skills = await prisma.skillWanted.findMany({
    where: { producerId: person.id, status: "active" },
    orderBy: { createdAt: "desc" },
    take: 10,
    select: { skill: true },
  });

  const profileDto = serializePublicProducerProfile({
    person,
    profile: person.producerProfile,
    products: products.map((product, index) => {
      const firstLocation = product.batches[0]?.pickupLocation;
      return {
        product,
        orderCount: orderCounts[index] ?? 0,
        pickupCityZip: {
          city: firstLocation?.city ?? null,
          postalCode: firstLocation?.postalCode ?? null,
        },
      };
    }),
    deliveryConfig: person.producerDeliveryConfig,
    skillsWanted: skills.map((s) => s.skill),
    memberPostalCode,
  });

  const redirectTo =
    resolved.kind === "redirect"
      ? `/producers/${resolved.canonicalSlug}`
      : null;

  return { profile: profileDto, redirectTo };
}