import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/skill-wanted/keyword-notifications", () => ({
  dispatchSkillWantedKeywordNotifications: vi.fn().mockResolvedValue({
    keywordAlertsDispatched: 1,
  }),
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    person: { findUnique: vi.fn() },
    skillWanted: {
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
  },
}));

import { prisma } from "@/lib/db";

import { dispatchSkillWantedKeywordNotifications } from "./keyword-notifications";
import {
  createSkillWanted,
  softDeleteSkillWanted,
  updateSkillWanted,
} from "./service";
import { SkillWantedServiceError } from "./errors";

describe("skill wanted service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("creates skill and dispatches keyword alerts", async () => {
    vi.mocked(prisma.person.findUnique).mockResolvedValue({
      displayName: "Rosa's Kitchen",
    } as never);
    vi.mocked(prisma.skillWanted.create).mockResolvedValue({
      id: "sw1",
      producerId: "producer_1",
      skill: "Farm labor",
      description: null,
      status: "active",
      createdAt: new Date(),
    } as never);

    await createSkillWanted("producer_1", {
      skill: "Farm labor",
      description: null,
    });

    expect(dispatchSkillWantedKeywordNotifications).toHaveBeenCalledWith(
      expect.objectContaining({ skill: "Farm labor" }),
    );
  });

  it("rejects editing another producer entry (UC-SC-88)", async () => {
    vi.mocked(prisma.skillWanted.findUnique).mockResolvedValue({
      id: "sw1",
      producerId: "other",
      status: "active",
    } as never);

    await expect(
      updateSkillWanted("producer_1", "sw1", { skill: "Accounting" }),
    ).rejects.toBeInstanceOf(SkillWantedServiceError);

    await expect(
      updateSkillWanted("producer_1", "sw1", { skill: "Accounting" }),
    ).rejects.toMatchObject({ status: 403 });
  });

  it("soft-deletes entry for owner", async () => {
    vi.mocked(prisma.skillWanted.findUnique).mockResolvedValue({
      id: "sw1",
      producerId: "producer_1",
      status: "active",
    } as never);
    vi.mocked(prisma.skillWanted.update).mockResolvedValue({
      id: "sw1",
      producerId: "producer_1",
      skill: "Farm labor",
      description: null,
      status: "removed",
      createdAt: new Date(),
    } as never);

    const result = await softDeleteSkillWanted("producer_1", "sw1");
    expect(result.status).toBe("removed");
  });
});