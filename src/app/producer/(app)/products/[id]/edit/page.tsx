import Link from "next/link";
import { notFound } from "next/navigation";

import { ProductEditor } from "@/components/product/product-editor";
import { getMediaCapsForProducer } from "@/lib/media/caps";
import { requireProducerPage } from "@/lib/producer/page-guard";
import { getProducerProduct } from "@/lib/product/service";

type PageProps = { params: Promise<{ id: string }> };

export default async function EditProductPage({ params }: PageProps) {
  const { userId } = await requireProducerPage();
  const { id } = await params;
  const [product, caps] = await Promise.all([
    getProducerProduct(userId, id),
    getMediaCapsForProducer(userId),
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
      <ProductEditor mode="edit" initial={product} caps={caps} />
    </main>
  );
}