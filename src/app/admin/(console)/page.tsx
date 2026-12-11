import { TriageView } from "@/components/admin/triage-view";
import { loadTriageSnapshot } from "@/lib/admin/triage";

export default async function AdminTriagePage() {
  const snapshot = await loadTriageSnapshot();
  return <TriageView snapshot={snapshot} />;
}