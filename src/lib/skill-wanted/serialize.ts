import type { SkillWanted } from "@prisma/client";

export type SkillWantedDto = {
  id: string;
  skill: string;
  description: string | null;
  status: SkillWanted["status"];
  createdAt: string;
};

export function serializeSkillWanted(row: SkillWanted): SkillWantedDto {
  return {
    id: row.id,
    skill: row.skill,
    description: row.description,
    status: row.status,
    createdAt: row.createdAt.toISOString(),
  };
}