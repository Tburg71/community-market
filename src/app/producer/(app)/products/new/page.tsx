import Link from "next/link";

import { ProductEditor } from "@/components/product/product-editor";
import { getMediaCapsForProducer } from "@/lib/media/caps";
import { loadProducerCapacityUsage } from "@/lib/producer/capacity-limits";
import { requireProducerPage } from "@/lib/producer/page-guard";

export default async function NewProductPage() {
  const { userId } = await requireProducerPage();
  const [caps, usage] = await Promise.all([
    getMediaCapsForProducer(userId),
    loadProducerCapacityUsage(userId),
  ]);

  return (
    <main className="flex flex-1 flex-col gap-4 p-4 pb-24">
      <div className="flex items-center gap-2">
        <Link
          href="/producer/products"
          className="text-sm font-semibold text-primary"
        >
          ← Products
        </Link>
      </div>
      <h1 className="text-lg font-semibold text-neutral-900">New product</h1>
      <ProductEditor
        mode="create"
        caps={caps}
        capacity={{
          atActiveCap: usage.atActiveCap,
          activeCount: usage.activeCount,
          activeLimit: usage.activeLimit,
        }}
      />
    </main>
  );
}