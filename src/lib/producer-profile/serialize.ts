import type {
  Batch,
  MediaUpload,
  Person,
  Product,
  ProductChannel,
  ProductMedia,
  ProducerDeliveryConfig,
  ProducerProfile,
} from "@prisma/client";

import { buildBrowseCatalogItem } from "@/lib/member/browse-catalog";
import type { BrowseCatalogItem } from "@/lib/member/browse-catalog";
import { serializeDeliveryConfig } from "@/lib/delivery-config/serialize";
import { resolveReadyImageUrl } from "@/lib/media/image-variant-urls";

type CatalogProduct = Product & {
  channels: ProductChannel[];
  media: ProductMedia[];
  batches: (Batch & {
    pickupLocation?: { city: string; postalCode: string };
  })[];
};

function mediaPublicUrl(upload: MediaUpload | null | undefined): string | null {
  if (!upload) return null;
  if (upload.kind === "image" || upload.kind === "producer_logo") {
    return resolveReadyImageUrl(upload, "thumb");
  }
  return upload.processedUrl ?? upload.sourceUrl ?? null;
}

export type ProducerProfileSettingsDto = {
  slug: string;
  tagline: string | null;
  publicPath: string;
  logoMediaUploadId: string | null;
  logoUrl: string | null;
  profileVideoMediaUploadId: string | null;
  profileVideoUrl: string | null;
  profileVideoPosterUrl: string | null;
  displayName: string;
  suggestedSlug: string;
};

export type ProducerPublicProfileDto = {
  slug: string;
  tagline: string | null;
  displayName: string;
  trustBadgeTier: string;
  logoUrl: string | null;
  profileVideoUrl: string | null;
  profileVideoPosterUrl: string | null;
  products: BrowseCatalogItem[];
  skillsWanted: string[];
};

export function serializeProducerProfileSettings(input: {
  person: Pick<Person, "displayName">;
  profile: ProducerProfile & {
    logoMediaUpload: MediaUpload | null;
    profileVideoUpload: MediaUpload | null;
  };
  suggestedSlug: string;
}): ProducerProfileSettingsDto {
  return {
    slug: input.profile.slug,
    tagline: input.profile.tagline,
    publicPath: `/producers/${input.profile.slug}`,
    logoMediaUploadId: input.profile.logoMediaUploadId,
    logoUrl: mediaPublicUrl(input.profile.logoMediaUpload),
    profileVideoMediaUploadId: input.profile.profileVideoMediaUploadId,
    profileVideoUrl: mediaPublicUrl(input.profile.profileVideoUpload),
    profileVideoPosterUrl: input.profile.profileVideoUpload?.posterUrl ?? null,
    displayName: input.person.displayName,
    suggestedSlug: input.suggestedSlug,
  };
}

export function serializePublicProducerProfile(input: {
  person: Pick<Person, "id" | "displayName" | "trustBadgeTier">;
  profile: ProducerProfile & {
    logoMediaUpload: MediaUpload | null;
    profileVideoUpload: MediaUpload | null;
  };
  products: Array<{
    product: CatalogProduct;
    orderCount: number;
    pickupCityZip: { city: string | null; postalCode: string | null };
  }>;
  deliveryConfig: ProducerDeliveryConfig | null;
  skillsWanted: string[];
  memberPostalCode: string | null;
}): ProducerPublicProfileDto {
  const catalog: BrowseCatalogItem[] = input.products.map((row) =>
    buildBrowseCatalogItem({
      product: row.product,
      producer: {
        id: input.person.id,
        displayName: input.person.displayName,
        trustBadgeTier: input.person.trustBadgeTier,
        producerProfile: {
          slug: input.profile.slug,
          logoMediaUpload: input.profile.logoMediaUpload
            ? {
                processedUrl: input.profile.logoMediaUpload.processedUrl,
                sourceUrl: input.profile.logoMediaUpload.sourceUrl,
              }
            : null,
        },
        producerDeliveryConfig: input.deliveryConfig
          ? serializeDeliveryConfig(input.deliveryConfig)
          : null,
      },
      pickupCityZip: row.pickupCityZip,
      orderCount: row.orderCount,
      memberPostalCode: input.memberPostalCode,
    }),
  );

  return {
    slug: input.profile.slug,
    tagline: input.profile.tagline,
    displayName: input.person.displayName,
    trustBadgeTier: input.person.trustBadgeTier,
    logoUrl:
      resolveReadyImageUrl(input.profile.logoMediaUpload, "hero") ??
      resolveReadyImageUrl(input.profile.logoMediaUpload, "card"),
    profileVideoUrl: mediaPublicUrl(input.profile.profileVideoUpload),
    profileVideoPosterUrl: input.profile.profileVideoUpload?.posterUrl ?? null,
    products: catalog,
    skillsWanted: input.skillsWanted,
  };
}