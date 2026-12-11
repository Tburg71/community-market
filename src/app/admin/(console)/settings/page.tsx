export const dynamic = "force-dynamic";

import Link from "next/link";
import { redirect } from "next/navigation";

import { SystemConfigForm } from "@/components/admin/system-config-form";
import { auth } from "@/lib/auth";
import { loadFounderSystemConfig } from "@/lib/system-config/service";

export default async function AdminSettingsPage() {
  const session = await auth();
  const roles = session?.user?.roles ?? [];
  if (!roles.includes("founder")) {
    redirect("/admin");
  }

  const config = await loadFounderSystemConfig();

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold text-neutral-900">Settings</h1>
        <p className="mt-1 text-sm text-neutral-700">
          Founder-only platform configuration. Changes apply immediately; media
          caps apply to new uploads only.
        </p>
      </header>
      <SystemConfigForm initial={config} />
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