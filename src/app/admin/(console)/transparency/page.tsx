export const dynamic = "force-dynamic";

import { TransparencyPanel } from "@/components/transparency/transparency-panel";
import {
  computeTransparencyMetrics,
} from "@/lib/producer-application/transparency";
import { loadAllProducerApplicationsForMetrics } from "@/lib/producer-application/service";

export default async function AdminTransparencyPage() {
  const rows = await loadAllProducerApplicationsForMetrics();
  const metrics = computeTransparencyMetrics(rows);

  return (
    <TransparencyPanel metrics={metrics} className="max-w-2xl" />
  );
}