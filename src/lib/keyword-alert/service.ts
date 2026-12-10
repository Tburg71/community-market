import type { KeywordAlertStatus } from "@prisma/client";

import { prisma } from "@/lib/db";
import { MAX_KEYWORD_ALERTS_PER_MEMBER } from "@/lib/keyword-alert/constants";
import {
  countKeywordMatchesLast30Days,
  listRecentKeywordMatches,
} from "@/lib/keyword-alert/match-stats";
import { normalizeKeywordInput } from "@/lib/keyword-alert/normalize";

export type KeywordAlertDto = {
  id: string;
  keyword: string;
  status: KeywordAlertStatus;
  createdAt: string;
  lastNotifiedAt: string | null;
  matchesLast30Days: number;
};

export async function listMemberKeywordAlerts(
  memberId: string,
  now?: Date,
): Promise<KeywordAlertDto[]> {
  const rows = await prisma.keywordAlert.findMany({
    where: { memberId },
    orderBy: { createdAt: "desc" },
  });

  const enriched = await Promise.all(
    rows.map(async (row) => ({
      id: row.id,
      keyword: row.keyword,
      status: row.status,
      createdAt: row.createdAt.toISOString(),
      lastNotifiedAt: row.lastNotifiedAt?.toISOString() ?? null,
      matchesLast30Days: await countKeywordMatchesLast30Days(prisma, {
        personId: memberId,
        keyword: row.keyword,
        now,
      }),
    })),
  );

  return enriched;
}

export async function createMemberKeywordAlert(
  memberId: string,
  rawKeyword: string,
): Promise<
  | { ok: true; alert: KeywordAlertDto }
  | { ok: false; status: 409 | 422; error: string }
> {
  const keyword = normalizeKeywordInput(rawKeyword);
  if (!keyword) {
    return { ok: false, status: 422, error: "Keyword cannot be empty." };
  }

  const total = await prisma.keywordAlert.count({ where: { memberId } });
  if (total >= MAX_KEYWORD_ALERTS_PER_MEMBER) {
    return {
      ok: false,
      status: 422,
      error: `You've reached the maximum of ${MAX_KEYWORD_ALERTS_PER_MEMBER} keyword alerts.`,
    };
  }

  const duplicate = await prisma.keywordAlert.findFirst({
    where: { memberId, keyword },
    select: { id: true },
  });
  if (duplicate) {
    return {
      ok: false,
      status: 409,
      error: "You already have an alert for this keyword. Edit or pause the existing alert.",
    };
  }

  const created = await prisma.keywordAlert.create({
    data: { memberId, keyword, status: "active" },
  });

  return {
    ok: true,
    alert: {
      id: created.id,
      keyword: created.keyword,
      status: created.status,
      createdAt: created.createdAt.toISOString(),
      lastNotifiedAt: null,
      matchesLast30Days: 0,
    },
  };
}

export async function patchMemberKeywordAlert(
  memberId: string,
  alertId: string,
  status: KeywordAlertStatus,
): Promise<
  | { ok: true; alert: KeywordAlertDto }
  | { ok: false; status: 404 }
> {
  const existing = await prisma.keywordAlert.findFirst({
    where: { id: alertId, memberId },
  });
  if (!existing) return { ok: false, status: 404 };

  const updated = await prisma.keywordAlert.update({
    where: { id: alertId },
    data: { status },
  });

  const matchesLast30Days = await countKeywordMatchesLast30Days(prisma, {
    personId: memberId,
    keyword: updated.keyword,
  });

  return {
    ok: true,
    alert: {
      id: updated.id,
      keyword: updated.keyword,
      status: updated.status,
      createdAt: updated.createdAt.toISOString(),
      lastNotifiedAt: updated.lastNotifiedAt?.toISOString() ?? null,
      matchesLast30Days,
    },
  };
}

export async function deleteMemberKeywordAlert(
  memberId: string,
  alertId: string,
): Promise<{ ok: boolean; status: 404 | 204 }> {
  const existing = await prisma.keywordAlert.findFirst({
    where: { id: alertId, memberId },
    select: { id: true },
  });
  if (!existing) return { ok: false, status: 404 };

  await prisma.keywordAlert.delete({ where: { id: alertId } });
  return { ok: true, status: 204 };
}

export async function getMemberKeywordAlertDetail(
  memberId: string,
  alertId: string,
): Promise<
  | {
      ok: true;
      alert: KeywordAlertDto;
      recentMatches: Awaited<ReturnType<typeof listRecentKeywordMatches>>;
    }
  | { ok: false; status: 404 }
> {
  const row = await prisma.keywordAlert.findFirst({
    where: { id: alertId, memberId },
  });
  if (!row) return { ok: false, status: 404 };

  const matchesLast30Days = await countKeywordMatchesLast30Days(prisma, {
    personId: memberId,
    keyword: row.keyword,
  });
  const recentMatches = await listRecentKeywordMatches(prisma, {
    personId: memberId,
    keyword: row.keyword,
  });

  return {
    ok: true,
    alert: {
      id: row.id,
      keyword: row.keyword,
      status: row.status,
      createdAt: row.createdAt.toISOString(),
      lastNotifiedAt: row.lastNotifiedAt?.toISOString() ?? null,
      matchesLast30Days,
    },
    recentMatches,
  };
}