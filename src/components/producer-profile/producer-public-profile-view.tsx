import Image from "next/image";

import { ProductCard } from "@/components/member/product-card";
import { TrustBadge } from "@/components/member/trust-badge";
import type { ProducerPublicProfileDto } from "@/lib/producer-profile/serialize";

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
}

function ProducerLogoBanner({
  displayName,
  logoUrl,
}: {
  displayName: string;
  logoUrl: string | null;
}) {
  return (
    <div className="relative -mx-4 aspect-[2/1] max-h-48 w-[calc(100%+2rem)] bg-neutral-100">
      {logoUrl ? (
        <Image
          src={logoUrl}
          alt=""
          fill
          className="object-contain"
          sizes="100vw"
          unoptimized
          priority
        />
      ) : (
        <span
          aria-hidden
          className="flex h-full w-full items-center justify-center text-4xl font-semibold tracking-wide text-neutral-600"
        >
          {initials(displayName)}
        </span>
      )}
    </div>
  );
}

export function ProducerPublicProfileView({
  profile,
}: {
  profile: ProducerPublicProfileDto;
}) {
  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-3">
        <ProducerLogoBanner
          displayName={profile.displayName}
          logoUrl={profile.logoUrl}
        />
        <div className="flex flex-col items-center gap-3 pt-1 text-center">
          <div className="flex flex-wrap items-center justify-center gap-2">
            <h1 className="text-xl font-semibold text-neutral-900">
              {profile.displayName}
            </h1>
            <TrustBadge tier={profile.trustBadgeTier} showTooltip />
          </div>
          {profile.tagline ? (
            <p className="max-w-md text-sm text-neutral-700">{profile.tagline}</p>
          ) : null}
        </div>
      </header>

      {profile.profileVideoUrl ? (
        <section>
          <h2 className="text-xs font-bold tracking-wide text-neutral-500">
            PROFILE VIDEO
          </h2>
          <video
            className="mt-2 w-full rounded-md border border-neutral-200 bg-black"
            controls
            playsInline
            poster={profile.profileVideoPosterUrl ?? undefined}
            src={profile.profileVideoUrl}
          />
        </section>
      ) : null}

      {profile.skillsWanted.length > 0 ? (
        <section>
          <h2 className="text-xs font-bold tracking-wide text-neutral-500">
            SKILLS WANTED
          </h2>
          <p className="mt-1 text-sm text-neutral-700">
            {profile.skillsWanted.join(", ")}
          </p>
        </section>
      ) : null}

      <section>
        <h2 className="text-xs font-bold tracking-wide text-neutral-500">
          PRODUCTS
        </h2>
        <ul className="mt-2 flex flex-col gap-3">
          {profile.products.length === 0 ? (
            <li className="text-sm text-neutral-600">No active products yet.</li>
          ) : (
            profile.products.map((product) => (
              <li key={product.id}>
                <ProductCard product={product} showGrouping />
              </li>
            ))
          )}
        </ul>
      </section>
    </div>
  );
}