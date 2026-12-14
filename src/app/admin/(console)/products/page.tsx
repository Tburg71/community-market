export const dynamic = "force-dynamic";

import type { ProductGrouping, ProductStatus } from "@prisma/client";

import { AdminProductsFilters } from "@/components/admin/admin-products-filters";
import { AdminProductsList } from "@/components/admin/admin-products-list";
import {
  listAdminProductProducerOptions,
  listAdminProducts,
} from "@/lib/admin/override/queries";

type SearchParams = Promise<{
  grouping?: string;
  status?: string;
  producerId?: string;
}>;

function parseGrouping(raw: string | undefined): ProductGrouping | "all" {
  if (raw === "food" || raw === "livestock") return raw;
  return "all";
}

function parseStatus(raw: string | undefined): ProductStatus | "all" {
  if (raw === "draft" || raw === "active" || raw === "paused") return raw;
  return "all";
}

export default async function AdminProductsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const grouping = parseGrouping(params.grouping);
  const status = parseStatus(params.status);
  const producerId = params.producerId?.trim() || "";

  const [productList, producers] = await Promise.all([
    listAdminProducts({
      grouping,
      status,
      producerId: producerId || undefined,
    }),
    listAdminProductProducerOptions(),
  ]);

  const filterKey = `${grouping}:${status}:${producerId}`;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-neutral-900">Stores and products</h1>
        <p className="mt-2 max-w-2xl text-sm text-neutral-700">
          All products across producers. Open a product for read-only details,
          media removal, and pause or unpause actions.
        </p>
      </div>

      <AdminProductsFilters
        grouping={grouping}
        status={status}
        producerId={producerId}
        producers={producers}
      />

      <AdminProductsList
        initialProducts={productList.items}
        initialNextCursor={productList.nextCursor}
        totalCount={productList.totalCount}
        filterKey={filterKey}
        grouping={grouping}
        status={status}
        producerId={producerId}
      />
    </div>
  );
}