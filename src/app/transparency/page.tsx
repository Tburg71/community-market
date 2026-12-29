import Link from "next/link";

export const dynamic = "force-dynamic";

import { TransparencyPanel } from "@/components/transparency/transparency-panel";
import { computeTransparencyMetrics } from "@/lib/producer-application/transparency";
import { loadAllProducerApplicationsForMetrics } from "@/lib/producer-application/service";

export default async function PublicTransparencyPage() {
  const rows = await loadAllProducerApplicationsForMetrics();
  const metrics = computeTransparencyMetrics(rows);

  return (
    <div className="min-h-dvh bg-neutral-50">
      <header className="border-b border-neutral-200 bg-white px-4 py-4">
        <Link href="/" className="text-sm font-semibold text-primary">
          ← Community Market
        </Link>
      </header>
      <main className="mx-auto max-w-lg px-4 py-8">
        <TransparencyPanel metrics={metrics} />
      </main>
    </div>
  );
}