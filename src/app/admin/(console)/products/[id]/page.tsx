export const dynamic = "force-dynamic";

import Link from "next/link";
import { notFound } from "next/navigation";

import { AdminProductDetailView } from "@/components/admin/admin-product-detail-view";
import { loadAdminProductDetail } from "@/lib/admin/override/admin-product-detail";

export default async function AdminProductDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const product = await loadAdminProductDetail(id);
  if (!product) notFound();

  return (
    <div className="space-y-6">
      <div>
        <Link href="/admin/products" className="text-sm font-semibold text-primary">
          ← Products
        </Link>
        <h1 className="mt-2 text-2xl font-bold text-neutral-900">{product.name}</h1>
        <p className="mt-1 text-sm capitalize text-neutral-600">
          {product.producerName} · {product.status}
        </p>
      </div>
      <AdminProductDetailView product={product} />
    </div>
  );
}