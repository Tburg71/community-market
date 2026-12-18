import Link from "next/link";
import { notFound } from "next/navigation";

import { ProductEditor } from "@/components/product/product-editor";
import { getMediaCapsForProducer } from "@/lib/media/caps";
import { loadProducerCapacityUsage } from "@/lib/producer/capacity-limits";
import { requireProducerPage } from "@/lib/producer/page-guard";
import { getProducerProduct } from "@/lib/product/service";

type PageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ duplicated?: string }>;
};

export default async function EditProductPage({ params, searchParams }: PageProps) {
  const { userId } = await requireProducerPage();
  const { id } = await params;
  const query = await searchParams;
  const [product, caps, usage] = await Promise.all([
    getProducerProduct(userId, id),
    getMediaCapsForProducer(userId),
    loadProducerCapacityUsage(userId),
  ]);
  if (!product) notFound();

  return (
    <main className="flex flex-1 flex-col gap-4 p-4 pb-24">
      <Link
        href={`/producer/products/${id}`}
        className="text-sm font-semibold text-primary"
      >
        ← Product
      </Link>
      <h1 className="text-lg font-semibold text-neutral-900">Edit product</h1>
      {query.duplicated === "1" ? (
        <p
          className="rounded-md bg-primary-tint px-3 py-2 text-sm text-primary"
          role="status"
        >
          Draft created from duplicate. Add photos before you publish — media is
          not copied from the original.
        </p>
      ) : null}
      <ProductEditor
        mode="edit"
        initial={product}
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