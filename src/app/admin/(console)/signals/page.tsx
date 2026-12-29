import { TriageSignalsView } from "@/components/admin/triage-signals-view";
import { listOpenTriageSignalFlags } from "@/lib/admin/triage-signals-service";
import { serializeTriageSignalFlags } from "@/lib/admin/triage-signals-serialize";
import type { TriageSignalKind } from "@prisma/client";

function parseKind(
  raw: string | string[] | undefined,
): TriageSignalKind | undefined {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (value === "bid-collusion") return "bid_collusion";
  if (value === "queue-cancel") return "queue_cancel";
  return undefined;
}

export default async function AdminSignalsPage({
  searchParams,
}: {
  searchParams: Promise<{ kind?: string | string[] }>;
}) {
  const params = await searchParams;
  const kind = parseKind(params.kind);
  const flags = serializeTriageSignalFlags(
    await listOpenTriageSignalFlags({ kind }),
  );

  return (
    <TriageSignalsView flags={flags} activeKind={kind ?? "all"} />
  );
}