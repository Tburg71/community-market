import { notFound, redirect } from "next/navigation";

import { MemberPublicProfileView } from "@/components/member/member-public-profile-view";
import { AppHeader } from "@/components/layout/app-header";
import { auth } from "@/lib/auth";
import { loadMemberPublicProfile } from "@/lib/trust/member-profile-service";

type PageProps = { params: Promise<{ personId: string }> };

export default async function MemberProfilePage({ params }: PageProps) {
  const session = await auth();
  const { personId } = await params;

  if (!session?.user) {
    redirect(`/signin?callbackUrl=${encodeURIComponent(`/members/${personId}`)}`);
  }

  const profile = await loadMemberPublicProfile(session.user.id, personId);
  if (!profile) {
    notFound();
  }

  return (
    <>
      <AppHeader title={profile.displayName} backHref="/" />
      <main className="px-4 py-6">
        <MemberPublicProfileView profile={profile} />
      </main>
    </>
  );
}