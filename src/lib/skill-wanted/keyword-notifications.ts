import { prisma } from "@/lib/db";
import { keywordMatchesText } from "@/lib/keyword-alert/match";

export type SkillWantedKeywordNotificationResult = {
  keywordAlertsDispatched: number;
};

/**
 * Records keyword-alert intent when a producer adds a skills-wanted entry.
 * SMS delivery is deferred to the notifications phase.
 */
export async function dispatchSkillWantedKeywordNotifications(input: {
  skillWantedId: string;
  skill: string;
  producerDisplayName: string;
}): Promise<SkillWantedKeywordNotificationResult> {
  const keywordAlerts = await prisma.keywordAlert.findMany({
    where: { status: "active" },
    select: { id: true, keyword: true },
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
    console.info("skills-wanted keyword alerts (SMS deferred)", {
      skillWantedId: input.skillWantedId,
      skill: input.skill,
      producer: input.producerDisplayName,
      keywordAlerts: matching.length,
    });
  }

  return { keywordAlertsDispatched: matching.length };
}