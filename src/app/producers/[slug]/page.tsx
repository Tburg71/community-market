import { notFound, redirect } from "next/navigation";

import { ProducerPublicProfileView } from "@/components/producer-profile/producer-public-profile-view";
import { AppHeader } from "@/components/layout/app-header";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { loadPublicProducerProfile } from "@/lib/producer-profile/service";

type PageProps = { params: Promise<{ slug: string }> };

export default async function ProducerPublicProfilePage({ params }: PageProps) {
  const { slug } = await params;
  const session = await auth();
  const memberPostalCode = session?.user?.id
    ? (
        await prisma.person.findUnique({
          where: { id: session.user.id },
          select: { postalCode: true },
        })
      )?.postalCode ?? null
    : null;

  const result = await loadPublicProducerProfile(slug, memberPostalCode);
  if (!result) {
    notFound();
  }
  if (result.redirectTo) {
    redirect(result.redirectTo);
  }

  return (
    <>
      <AppHeader title={result.profile.displayName} backHref="/" />
      <main className="px-4 pb-8">
        <ProducerPublicProfileView profile={result.profile} />
      </main>
    </>
  );
}