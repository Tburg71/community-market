import { ProducerMyPlanView } from "@/components/producer/producer-my-plan-view";
import { loadProducerMyPlan } from "@/lib/producer/my-plan";
import { requireProducerPage } from "@/lib/producer/page-guard";

export default async function ProducerMyPlanPage() {
  const { userId } = await requireProducerPage();
  const plan = await loadProducerMyPlan(userId);

  return <ProducerMyPlanView plan={plan} />;
}