"use client";

import type { ProductGrouping, ProductStatus } from "@prisma/client";
import { useRouter } from "next/navigation";

import type { AdminProductProducerOption } from "@/lib/admin/override/queries";

const GROUPING_OPTIONS: Array<{ value: ProductGrouping | "all"; label: string }> =
  [
    { value: "all", label: "All groupings" },
    { value: "food", label: "Food" },
    { value: "livestock", label: "Livestock" },
  ];

const STATUS_OPTIONS: Array<{ value: ProductStatus | "all"; label: string }> = [
  { value: "all", label: "All statuses" },
  { value: "draft", label: "Draft" },
  { value: "active", label: "Active" },
  { value: "paused", label: "Paused" },
];

function buildQuery(input: {
  grouping: ProductGrouping | "all";
  status: ProductStatus | "all";
  producerId: string;
}): string {
  const params = new URLSearchParams();
  if (input.grouping !== "all") params.set("grouping", input.grouping);
  if (input.status !== "all") params.set("status", input.status);
  if (input.producerId) params.set("producerId", input.producerId);
  const qs = params.toString();
  return qs ? `?${qs}` : "";
}

export function AdminProductsFilters({
  grouping,
  status,
  producerId,
  producers,
}: {
  grouping: ProductGrouping | "all";
  status: ProductStatus | "all";
  producerId: string;
  producers: AdminProductProducerOption[];
}) {
  const router = useRouter();

  function navigate(next: {
    grouping: ProductGrouping | "all";
    status: ProductStatus | "all";
    producerId: string;
  }) {
    router.push(`/admin/products${buildQuery(next)}`);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {GROUPING_OPTIONS.map((option) => (
          <button
            key={option.value}
            type="button"
            onClick={() =>
              navigate({ grouping: option.value, status, producerId })
            }
            className={`min-h-11 rounded-md px-3 text-sm font-semibold ${
              grouping === option.value ?
                "bg-primary text-white"
              : "border border-neutral-300 bg-white text-neutral-800"
            }`}
          >
            {option.label}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        {STATUS_OPTIONS.map((option) => (
          <button
            key={option.value}
            type="button"
            onClick={() =>
              navigate({ grouping, status: option.value, producerId })
            }
            className={`min-h-11 rounded-md px-3 text-sm font-semibold ${
              status === option.value ?
                "bg-primary text-white"
              : "border border-neutral-300 bg-white text-neutral-800"
            }`}
          >
            {option.label}
          </button>
        ))}
      </div>
      <div>
        <label
          htmlFor="admin-products-producer"
          className="text-xs font-semibold uppercase tracking-wide text-neutral-500"
        >
          Producer
        </label>
        <select
          id="admin-products-producer"
          value={producerId}
          onChange={(event) =>
            navigate({
              grouping,
              status,
              producerId: event.target.value,
            })
          }
          className="mt-1 block min-h-11 w-full max-w-md rounded-md border border-neutral-300 bg-white px-3 text-sm text-neutral-900"
        >
          <option value="">All producers</option>
          {producers.map((producer) => (
            <option key={producer.id} value={producer.id}>
              {producer.displayName}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}