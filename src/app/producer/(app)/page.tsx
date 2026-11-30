import Link from "next/link";

export default async function ProducerDashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ welcome?: string }>;
}) {
  const params = await searchParams;
  const showWelcome = params.welcome === "1";

  return (
    <main className="flex flex-1 flex-col gap-6 p-4 pb-24">
      {showWelcome ? (
        <p
          className="rounded-md bg-primary-tint px-3 py-2 text-sm text-primary"
          role="status"
        >
          Your store is ready. Welcome!
        </p>
      ) : null}
      <h1 className="text-xl font-semibold text-neutral-900">Dashboard</h1>
      <p className="text-sm text-neutral-700">
        Welcome! Create products and batches from here once those screens are
        fully wired in later tasks.
      </p>
      <div className="flex flex-col gap-2">
        <Link
          href="/producer/products"
          className="min-h-11 flex items-center justify-center rounded-md bg-primary text-sm font-semibold text-white"
        >
          Products
        </Link>
        <Link
          href="/producer/settings/locations"
          className="min-h-11 flex items-center justify-center rounded-md border border-neutral-200 bg-white text-sm font-semibold text-primary"
        >
          Pickup locations
        </Link>
      </div>
    </main>
  );
}