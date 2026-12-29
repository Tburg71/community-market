export const dynamic = "force-dynamic";

import { notFound } from "next/navigation";

import { AdminDisputeDetailView } from "@/components/admin/admin-dispute-detail-view";
import { getAdminDisputeDetail } from "@/lib/admin/disputes/queries";

type Params = Promise<{ id: string }>;

export default async function AdminDisputeDetailPage({
  params,
}: {
  params: Params;
}) {
  const { id } = await params;
  const dispute = await getAdminDisputeDetail(id);
  if (!dispute) notFound();

  return <AdminDisputeDetailView dispute={dispute} />;
}