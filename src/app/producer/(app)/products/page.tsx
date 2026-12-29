import Link from "next/link";

import { requireProducerPage } from "@/lib/producer/page-guard";
import { listProducerProducts } from "@/lib/product/service";

function formatPrice(cents: number | null): string {
  if (cents == null) return "Trade";
  return `$${(cents / 100).toFixed(2)}`;
}

export default async function ProducerProductsPage() {
  const { userId } = await requireProducerPage();
  const products = await listProducerProducts(userId);

  return (
    <main className="flex flex-1 flex-col gap-4 p-4 pb-24">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-lg font-semibold text-neutral-900">Products</h1>
        <Link
          href="/producer/products/new"
          className="flex min-h-11 items-center rounded-md bg-primary px-4 text-sm font-semibold text-white"
        >
          + New
        </Link>
      </div>

      {products.length === 0 ? (
        <p className="text-sm text-neutral-500">
          Create your first product to start listing food or livestock.
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {products.map((product) => (
            <li
              key={product.id}
              className="rounded-md border border-neutral-200 bg-white p-4 shadow-card"
            >
              <div className="flex gap-3">
                {product.media[0]?.kind === "image" ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={product.media[0].url}
                    alt=""
                    className="h-16 w-16 rounded-md object-cover"
                  />
                ) : (
                  <div className="flex h-16 w-16 items-center justify-center rounded-md bg-neutral-100 text-xs text-neutral-500">
                    No photo
                  </div>
                )}
                <div className="flex-1">
                  <p className="flex flex-wrap items-center gap-2 font-semibold text-neutral-900">
                    {product.name}
                    {product.status === "draft" ? (
                      <span className="rounded-full bg-neutral-200 px-2 py-0.5 text-xs font-semibold text-neutral-700">
                        Draft
                      </span>
                    ) : null}
                    {product.status === "paused" ? (
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-900">
                        Paused
                      </span>
                    ) : null}
                  </p>
                  <p className="text-sm text-neutral-600">
                    {product.grouping === "food" ? "Food" : "Livestock"} ·{" "}
                    {product.sizeValue} {product.sizeUnit}
                  </p>
                  <p className="text-sm text-neutral-700">
                    {formatPrice(product.channels.buyNow.priceCents)}
                    {product.channels.trade.enabled ? " · Accept trade" : ""}
                  </p>
                  <p className="text-sm text-neutral-500">
                    {product.activeBatchCount} active batch
                    {product.activeBatchCount === 1 ? "" : "es"}
                  </p>
                </div>
              </div>
              <Link
                href={`/producer/products/${product.id}`}
                className="mt-3 flex min-h-11 items-center justify-center rounded-md border border-neutral-200 text-sm font-semibold text-primary"
              >
                View
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}