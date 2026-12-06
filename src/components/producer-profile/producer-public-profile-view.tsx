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

export function ProducerPublicProfileView({
  profile,
}: {
  profile: ProducerPublicProfileDto;
}) {
  return (
    <div className="flex flex-col gap-6 pt-4">
      <header className="flex flex-col items-center gap-3 text-center">
        {profile.logoUrl ? (
          <Image
            src={profile.logoUrl}
            alt=""
            width={96}
            height={96}
            className="h-24 w-24 rounded-full object-cover"
            unoptimized
          />
        ) : (
          <span
            aria-hidden
            className="flex h-24 w-24 items-center justify-center rounded-full bg-neutral-200 text-2xl font-semibold text-neutral-700"
          >
            {initials(profile.displayName)}
          </span>
        )}
        <div className="flex flex-wrap items-center justify-center gap-2">
          <h1 className="text-xl font-semibold text-neutral-900">
            {profile.displayName}
          </h1>
          <TrustBadge tier={profile.trustBadgeTier} showTooltip />
        </div>
        {profile.tagline ? (
          <p className="max-w-md text-sm text-neutral-700">{profile.tagline}</p>
        ) : null}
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