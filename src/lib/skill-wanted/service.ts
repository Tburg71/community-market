import { prisma } from "@/lib/db";

import { SkillWantedServiceError } from "./errors";
import { dispatchSkillWantedKeywordNotifications } from "./keyword-notifications";
import { serializeSkillWanted, type SkillWantedDto } from "./serialize";
import type {
  CreateSkillWantedBody,
  PatchSkillWantedBody,
} from "./validation";

export async function listProducerSkillWanted(
  producerId: string,
): Promise<SkillWantedDto[]> {
  const rows = await prisma.skillWanted.findMany({
    where: { producerId },
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
  });
  return rows.map(serializeSkillWanted);
}

export type SkillWantedBrowseEntry = {
  id: string;
  skill: string;
  description: string | null;
};

export type SkillWantedBrowseGroup = {
  producerId: string;
  producerDisplayName: string;
  producerSlug: string | null;
  producerTagline: string | null;
  entries: SkillWantedBrowseEntry[];
};

export async function listActiveSkillsForBrowse(input?: {
  producerId?: string | null;
}): Promise<SkillWantedBrowseGroup[]> {
  const rows = await prisma.skillWanted.findMany({
    where: {
      status: "active",
      ...(input?.producerId ? { producerId: input.producerId } : {}),
    },
    orderBy: [{ producer: { displayName: "asc" } }, { skill: "asc" }],
    include: {
      producer: {
        select: {
          id: true,
          displayName: true,
          producerProfile: { select: { tagline: true, slug: true } },
        },
      },
    },
  });

  const byProducer = new Map<string, SkillWantedBrowseGroup>();
  for (const row of rows) {
    let group = byProducer.get(row.producerId);
    if (!group) {
      group = {
        producerId: row.producer.id,
        producerDisplayName: row.producer.displayName,
        producerSlug: row.producer.producerProfile?.slug ?? null,
        producerTagline: row.producer.producerProfile?.tagline ?? null,
        entries: [],
      };
      byProducer.set(row.producerId, group);
    }
    group.entries.push({
      id: row.id,
      skill: row.skill,
      description: row.description,
    });
  }

  return [...byProducer.values()];
}

export async function getSkillWantedDetailForMember(
  skillWantedId: string,
  memberId: string,
) {
  const row = await prisma.skillWanted.findUnique({
    where: { id: skillWantedId },
    include: {
      producer: {
        select: {
          id: true,
          displayName: true,
          producerProfile: { select: { tagline: true, slug: true } },
        },
      },
    },
  });
  if (!row || row.status !== "active") {
    throw new SkillWantedServiceError("Skill not found", 404);
  }

  const related = await prisma.skillWanted.findMany({
    where: {
      producerId: row.producerId,
      status: "active",
      id: { not: row.id },
    },
    orderBy: { skill: "asc" },
    select: { id: true, skill: true, description: true },
  });

  const producerProducts = await prisma.product.findMany({
    where: { producerId: row.producerId, status: "active" },
    orderBy: { name: "asc" },
    select: { id: true, name: true },
  });

  return {
    entry: {
      id: row.id,
      skill: row.skill,
      description: row.description,
      producerId: row.producerId,
      producerDisplayName: row.producer.displayName,
      producerSlug: row.producer.producerProfile?.slug ?? null,
      producerTagline: row.producer.producerProfile?.tagline ?? null,
    },
    relatedSkills: related,
    producerProducts,
    memberId,
  };
}

async function assertSkillWantedOwner(
  skillWantedId: string,
  producerId: string,
) {
  const row = await prisma.skillWanted.findUnique({
    where: { id: skillWantedId },
    select: { id: true, producerId: true, status: true },
  });
  if (!row) {
    throw new SkillWantedServiceError("Skill not found", 404);
  }
  if (row.producerId !== producerId) {
    throw new SkillWantedServiceError("Forbidden", 403);
  }
  return row;
}

export async function createSkillWanted(
  producerId: string,
  body: CreateSkillWantedBody,
): Promise<SkillWantedDto> {
  const producer = await prisma.person.findUnique({
    where: { id: producerId },
    select: { displayName: true },
  });
  if (!producer) {
    throw new SkillWantedServiceError("Producer not found", 404);
  }

  const created = await prisma.skillWanted.create({
    data: {
      producerId,
      skill: body.skill.trim(),
      description: body.description,
      status: "active",
    },
  });

  void dispatchSkillWantedKeywordNotifications({
    skillWantedId: created.id,
    skill: created.skill,
    producerDisplayName: producer.displayName,
  }).catch((error) => {
    console.error("skill wanted keyword notification failed", error);
  });

  return serializeSkillWanted(created);
}

export async function updateSkillWanted(
  producerId: string,
  skillWantedId: string,
  body: PatchSkillWantedBody,
): Promise<SkillWantedDto> {
  await assertSkillWantedOwner(skillWantedId, producerId);

  const updated = await prisma.skillWanted.update({
    where: { id: skillWantedId },
    data: {
      ...(body.skill !== undefined ? { skill: body.skill.trim() } : {}),
      ...(body.description !== undefined ? { description: body.description } : {}),
    },
  });

  return serializeSkillWanted(updated);
}

export async function softDeleteSkillWanted(
  producerId: string,
  skillWantedId: string,
): Promise<SkillWantedDto> {
  await assertSkillWantedOwner(skillWantedId, producerId);

  const updated = await prisma.skillWanted.update({
    where: { id: skillWantedId },
    data: { status: "removed" },
  });

  return serializeSkillWanted(updated);
}

export async function loadSkillsTradeOfferContext(
  memberId: string,
  skillWantedIds: string[],
) {
  if (skillWantedIds.length === 0) {
    throw new SkillWantedServiceError(
      "Select at least one skill to offer a trade.",
      422,
    );
  }

  const rows = await prisma.skillWanted.findMany({
    where: { id: { in: skillWantedIds }, status: "active" },
    include: {
      producer: {
        select: {
          id: true,
          displayName: true,
          producerDeliveryConfig: true,
        },
      },
    },
  });

  if (rows.length !== skillWantedIds.length) {
    throw new SkillWantedServiceError(
      "One or more skills are no longer available.",
      422,
    );
  }

  const producerIds = new Set(rows.map((row) => row.producerId));
  if (producerIds.size > 1) {
    throw new SkillWantedServiceError(
      "Select skills from one producer at a time.",
      422,
    );
  }

  const producer = rows[0]!.producer;
  const member = await prisma.person.findUnique({
    where: { id: memberId },
    select: { postalCode: true },
  });
  if (!member) {
    throw new SkillWantedServiceError("Member not found", 404);
  }

  const producerProducts = await prisma.product.findMany({
    where: { producerId: producer.id, status: "active" },
    orderBy: { name: "asc" },
    select: { id: true, name: true },
  });

  const relatedSkills = await prisma.skillWanted.findMany({
    where: {
      producerId: producer.id,
      status: "active",
      id: { notIn: skillWantedIds },
    },
    orderBy: { skill: "asc" },
    select: { id: true, skill: true, description: true },
  });

  return {
    producerId: producer.id,
    producerDisplayName: producer.displayName,
    skills: rows.map((row) => ({
      id: row.id,
      skill: row.skill,
      description: row.description,
    })),
    memberPostalCode: member.postalCode,
    deliveryConfig: producer.producerDeliveryConfig,
    producerProducts,
    relatedSkills,
  };
}