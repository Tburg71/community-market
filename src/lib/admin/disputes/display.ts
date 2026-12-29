export function formatDisputeDisplayRef(disputeId: string): string {
  const suffix = disputeId.replace(/\D/g, "").slice(-4) || disputeId.slice(-4);
  return `D-${suffix.padStart(4, "0").slice(-4)}`;
}