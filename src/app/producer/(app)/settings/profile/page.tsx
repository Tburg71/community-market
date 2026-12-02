import Link from "next/link";

import { ProducerProfileBrandingForm } from "@/components/producer-profile/producer-profile-branding-form";
import { requireProducerPage } from "@/lib/producer/page-guard";

export default async function ProducerPublicProfileSettingsPage() {
  await requireProducerPage();

  return (
    <main className="flex flex-1 flex-col gap-4 p-4 pb-8">
      <div className="flex items-center gap-2">
        <Link
          href="/producer/settings"
          className="text-sm font-semibold text-primary"
        >
          ← Settings
        </Link>
      </div>
      <h1 className="text-lg font-semibold text-neutral-900">Public profile</h1>
      <ProducerProfileBrandingForm />
    </main>
  );
}