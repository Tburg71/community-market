export const dynamic = "force-dynamic";

import Link from "next/link";
import { redirect } from "next/navigation";

import { FounderTransferForm } from "@/components/admin/founder-transfer-form";
import { auth } from "@/lib/auth";
import { listFounderTransferCandidates } from "@/lib/admin/user-management/service";

export default async function FounderTransferPage() {
  const session = await auth();
  const roles = session?.user?.roles ?? [];
  if (!roles.includes("founder")) {
    redirect("/admin/settings");
  }

  const admins = await listFounderTransferCandidates();

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/admin/settings"
          className="text-sm font-semibold text-primary"
        >
          ← Settings
        </Link>
        <h1 className="mt-2 text-2xl font-bold text-neutral-900">
          Transfer founder role
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-neutral-700">
          You are currently the founder. Choose another admin, provide a reason,
          and confirm to transfer.
        </p>
      </div>
      <FounderTransferForm admins={admins} />
    </div>
  );
}