import { prisma } from "@/lib/db";
import { keywordMatchesText } from "@/lib/keyword-alert/match";
import { dispatchKeywordSkillWantedAlerts } from "@/lib/keyword-alert/sms-dispatch";

export type SkillWantedKeywordNotificationResult = {
  keywordAlertsDispatched: number;
};

/** Keyword-alert SMS when a producer adds a skills-wanted entry (§8.2). */
export async function dispatchSkillWantedKeywordNotifications(input: {
  skillWantedId: string;
  skill: string;
  producerDisplayName: string;
}): Promise<SkillWantedKeywordNotificationResult> {
  const keywordAlerts = await prisma.keywordAlert.findMany({
    where: { status: "active" },
    select: { id: true, keyword: true, memberId: true },
  });

  const matching = keywordAlerts.filter((row) =>
    keywordMatchesText(row.keyword, input.skill),
  );

  const now = new Date();
  if (matching.length > 0) {
    await prisma.keywordAlert.updateMany({
      where: { id: { in: matching.map((row) => row.id) } },
      data: { lastNotifiedAt: now },
    });
  }

  const keywordAlertsDispatched = await dispatchKeywordSkillWantedAlerts({
    skillWantedId: input.skillWantedId,
    skill: input.skill,
    producerDisplayName: input.producerDisplayName,
    memberIds: matching.map((row) => row.memberId),
  });

  return { keywordAlertsDispatched };
}