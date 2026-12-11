export const dynamic = "force-dynamic";

import Link from "next/link";
import { redirect } from "next/navigation";

import { AdminSectionPlaceholder } from "@/components/admin/admin-section-placeholder";
import { auth } from "@/lib/auth";

export default async function AdminSettingsPage() {
  const session = await auth();
  const roles = session?.user?.roles ?? [];
  if (!roles.includes("founder")) {
    redirect("/admin");
  }

  return (
    <div className="space-y-6">
      <AdminSectionPlaceholder
        title="System settings"
        description="Founder-only SystemConfig editor (coming in a later task)."
      />
      <section className="rounded-lg border border-neutral-200 bg-white p-4 shadow-sm">
        <h2 className="text-sm font-semibold text-neutral-900">Founder actions</h2>
        <p className="mt-1 text-sm text-neutral-700">
          Transfer the founder role to another admin when you are ready to hand
          off platform ownership.
        </p>
        <Link
          href="/admin/settings/founder-transfer"
          className="mt-3 inline-flex min-h-11 items-center rounded-md bg-primary px-4 text-sm font-semibold text-white"
        >
          Transfer founder role
        </Link>
      </section>
    </div>
  );
}