import Link from "next/link";

import { ProductEditor } from "@/components/product/product-editor";
import { getMediaCapsForProducer } from "@/lib/media/caps";
import { requireProducerPage } from "@/lib/producer/page-guard";

export default async function NewProductPage() {
  const { userId } = await requireProducerPage();
  const caps = await getMediaCapsForProducer(userId);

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
      <ProductEditor mode="create" caps={caps} />
    </main>
  );
}