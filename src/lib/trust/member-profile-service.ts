import { prisma } from "@/lib/db";

export type MemberPublicProfileDto = {
  personId: string;
  displayName: string;
  trustBadgeTier: string;
  memberSinceLabel: string;
  isSelf: boolean;
};

export async function loadMemberPublicProfile(
  viewerId: string,
  personId: string,
): Promise<MemberPublicProfileDto | null> {
  const person = await prisma.person.findUnique({
    where: { id: personId },
    select: {
      id: true,
      displayName: true,
      trustBadgeTier: true,
      createdAt: true,
    },
  });

  if (!person) {
    return null;
  }

  const memberSinceLabel = new Intl.DateTimeFormat("en-US", {
    month: "long",
    year: "numeric",
  }).format(person.createdAt);

  return {
    personId: person.id,
    displayName: person.displayName,
    trustBadgeTier: person.trustBadgeTier,
    memberSinceLabel,
    isSelf: viewerId === person.id,
  };
}