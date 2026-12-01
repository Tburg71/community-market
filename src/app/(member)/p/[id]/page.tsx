import { redirect } from "next/navigation";

import { ProductDetailView } from "@/components/member/product-detail-view";
import { AppHeader } from "@/components/layout/app-header";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";

type PageProps = { params: Promise<{ id: string }> };

export default async function ProductDetailPage({ params }: PageProps) {
  const session = await auth();
  if (!session?.user) {
    const { id } = await params;
    redirect(`/signin?callbackUrl=${encodeURIComponent(`/p/${id}`)}`);
  }

  const { id } = await params;
  const product = await prisma.product.findFirst({
    where: { id, status: "active" },
    select: { name: true },
  });

  return (
    <>
      <AppHeader
        title={product?.name ?? "Product"}
        backHref="/browse"
      />
      <main>
        <ProductDetailView productId={id} />
      </main>
    </>
  );
}