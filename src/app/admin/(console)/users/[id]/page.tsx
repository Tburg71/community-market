export const dynamic = "force-dynamic";

import Link from "next/link";
import { notFound } from "next/navigation";

import { AdminPaymentQrsSection } from "@/components/admin/admin-payment-qrs-section";
import { AdminUserDetailActions } from "@/components/admin/admin-user-detail-actions";
import { listActivePaymentQrsForPerson } from "@/lib/admin/override/queries";
import { getAdminUserDetail } from "@/lib/admin/user-management/service";
import { auth } from "@/lib/auth";

export default async function AdminUserDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await auth();
  const viewerId = session?.user?.id ?? "";
  const { id } = await params;
  const [user, paymentQrs] = await Promise.all([
    getAdminUserDetail(id),
    listActivePaymentQrsForPerson(id),
  ]);
  if (!user) notFound();

  const roleBadges = [
    user.roles.includes("founder") ? "Founder" : null,
    user.roles.includes("admin") ? "Admin" : null,
    user.roles.includes("producer") ? "Producer" : null,
    user.roles.includes("member") ? "Member" : null,
  ].filter(Boolean);

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/admin/users"
          className="text-sm font-semibold text-primary"
        >
          ← Users
        </Link>
        <h1 className="mt-2 text-2xl font-bold text-neutral-900">
          {user.displayName}
        </h1>
        <div className="mt-2 flex flex-wrap gap-2">
          {roleBadges.map((label) => (
            <span
              key={label}
              className="rounded-full bg-neutral-100 px-2 py-0.5 text-xs font-medium text-neutral-700"
            >
              {label}
            </span>
          ))}
        </div>
        <p className="mt-2 text-sm text-neutral-700">
          {user.email} · {user.phoneE164}
        </p>
        <p className="text-sm text-neutral-600">
          Joined{" "}
          {user.createdAt.toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            year: "numeric",
          })}
          {user.postalCode ? ` · ZIP ${user.postalCode}` : ""}
        </p>
      </div>

      <AdminUserDetailActions user={user} viewerId={viewerId} />

      <section className="space-y-3 rounded-lg border border-neutral-200 bg-white p-4 shadow-sm">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
          Payment QR codes
        </h2>
        <AdminPaymentQrsSection qrs={paymentQrs} />
      </section>

      {user.latestProducerApplication && !user.roles.includes("producer") ? (
        <section className="space-y-2 rounded-lg border border-neutral-200 bg-white p-4 shadow-sm">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
            Producer application
          </h2>
          <p className="text-sm font-medium capitalize text-neutral-900">
            Status: {user.latestProducerApplication.status}
          </p>
          {user.latestProducerApplication.note ? (
            <p className="text-sm text-neutral-800">
              {user.latestProducerApplication.note}
            </p>
          ) : null}
          <p className="text-xs text-neutral-500">
            Submitted{" "}
            {user.latestProducerApplication.createdAt.toLocaleString("en-US")}
            {user.latestProducerApplication.decidedAt
              ? ` · Decided ${user.latestProducerApplication.decidedAt.toLocaleString("en-US")}`
              : ""}
          </p>
        </section>
      ) : null}

      {user.roles.includes("producer") ? (
        <section className="space-y-2 rounded-lg border border-neutral-200 bg-white p-4 shadow-sm">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
            Producer info
          </h2>
          <p className="text-sm text-neutral-800">
            {user.producerProductCount} products · {user.producerActiveBatchCount}{" "}
            active batches
          </p>
          <p className="text-sm text-neutral-800">
            {user.pickupLocationCount} pickup locations · {user.skillsWantedCount}{" "}
            skills wanted
          </p>
          {user.producerSlug ? (
            <p className="text-sm text-neutral-600">Slug: {user.producerSlug}</p>
          ) : null}
        </section>
      ) : null}

      <section className="space-y-2 rounded-lg border border-neutral-200 bg-white p-4 shadow-sm">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
          Admin log (about this user)
        </h2>
        {user.recentAdminActions.length === 0 ? (
          <p className="text-sm text-neutral-600">No admin actions yet.</p>
        ) : (
          <ul className="space-y-2">
            {user.recentAdminActions.map((row) => (
              <li
                key={row.id}
                className="border-b border-neutral-100 pb-2 text-sm last:border-0"
              >
                <p className="font-medium text-neutral-900">
                  {row.action} · {row.adminDisplayName}
                </p>
                <p className="text-neutral-700">{row.reason}</p>
                <p className="text-xs text-neutral-500">
                  {row.createdAt.toLocaleString("en-US")}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}