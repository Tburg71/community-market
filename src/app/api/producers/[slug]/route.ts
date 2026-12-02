import { NextResponse } from "next/server";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { loadPublicProducerProfile } from "@/lib/producer-profile/service";

type RouteContext = { params: Promise<{ slug: string }> };

export async function GET(_request: Request, context: RouteContext) {
  const { slug } = await context.params;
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
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return NextResponse.json({
    profile: result.profile,
    redirectTo: result.redirectTo,
  });
}