import { redirect } from "next/navigation";

import { auth } from "@/lib/auth";
import { hasProducerAccess } from "@/lib/roles";

export async function requireProducerPage() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/signin");
  }
  if (!hasProducerAccess(session.user.roles)) {
    redirect("/?producer_required=1");
  }
  return { userId: session.user.id };
}