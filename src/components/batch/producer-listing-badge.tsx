import type { FoodListingStyle } from "@/lib/product/food-fulfillment-kind";
import { producerListingBadgeLabel } from "@/lib/batch/food-fulfillment-producer";

type Props = {
  style: FoodListingStyle;
};

export function ProducerListingBadge({ style }: Props) {
  const label = producerListingBadgeLabel(style);
  const className =
    style === "ready_now"
      ? "border-emerald-200 bg-emerald-50 text-emerald-900"
      : "border-sky-200 bg-sky-50 text-sky-900";

  return (
    <span
      className={`inline-flex min-h-7 items-center rounded-full border px-2.5 text-xs font-semibold ${className}`}
    >
      {label}
    </span>
  );
}