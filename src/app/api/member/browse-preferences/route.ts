import { NextResponse } from "next/server";

import { requireSession } from "@/lib/api/session-auth";
import {
  parseBrowsePreferencesPatch,
  resolveBrowseGroupingFilter,
  resolveBrowseSortOption,
} from "@/lib/member/browse-preferences";
import { prisma } from "@/lib/db";

export async function PATCH(request: Request) {
  const auth = await requireSession();
  if (!auth.ok) return auth.response;

  const json: unknown = await request.json().catch(() => null);
  const parsed = parseBrowsePreferencesPatch(json);
  if (!parsed.ok) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error },
      { status: 422 },
    );
  }

  if (
  parsed.value.browseGroupingFilter === undefined &&
  parsed.value.browseSortOption === undefined
  ) {
    return NextResponse.json(
      { error: "No preference fields to update" },
      { status: 422 },
    );
  }

  const updated = await prisma.person.update({
    where: { id: auth.userId },
    data: {
      ...(parsed.value.browseGroupingFilter !== undefined
        ? { browseGroupingFilter: parsed.value.browseGroupingFilter }
        : {}),
      ...(parsed.value.browseSortOption !== undefined
        ? { browseSortOption: parsed.value.browseSortOption }
        : {}),
    },
    select: {
      browseGroupingFilter: true,
      browseSortOption: true,
    },
  });

  return NextResponse.json({
    browseGroupingFilter: resolveBrowseGroupingFilter(
      updated.browseGroupingFilter,
    ),
    browseSortOption: resolveBrowseSortOption(updated.browseSortOption),
  });
}