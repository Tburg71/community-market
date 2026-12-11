import { AdminSectionPlaceholder } from "@/components/admin/admin-section-placeholder";

export default function AdminAuditPage() {
  return (
    <AdminSectionPlaceholder
      title="Audit log"
      description="Append-only admin action history. SMS delivery and job failure signals may be investigated here."
    />
  );
}