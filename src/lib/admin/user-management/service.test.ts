import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({
  prisma: {
    person: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      count: vi.fn(),
      update: vi.fn(),
    },
    role: { deleteMany: vi.fn(), create: vi.fn() },
    $transaction: vi.fn(),
    adminAction: { create: vi.fn(), findMany: vi.fn() },
    batch: { count: vi.fn() },
    product: { findMany: vi.fn() },
  },
}));

vi.mock("@/lib/password", () => ({
  hashPassword: vi.fn().mockResolvedValue("hashed"),
}));

vi.mock("@/lib/email/user-management-notifications", () => ({
  dispatchPersonRemovedEmail: vi.fn(),
  dispatchFounderTransferEmails: vi.fn(),
  dispatchProducerRevokedEmail: vi.fn(),
}));

vi.mock("@/lib/auction/bid-close-notifications", () => ({
  notifyNextProvisionalBidWinner: vi.fn(),
}));

vi.mock("./member-cascade", () => ({
  cascadeMemberRemoval: vi.fn().mockResolvedValue({
    ordersCancelled: 0,
    queueEntriesCancelled: 0,
    bidsLost: 0,
    bidPromotions: [],
  }),
}));

vi.mock("./producer-cascade", () => ({
  cascadeProducerRemoval: vi.fn(),
}));

import { prisma } from "@/lib/db";
import {
  dispatchFounderTransferEmails,
  dispatchPersonRemovedEmail,
  dispatchProducerRevokedEmail,
} from "@/lib/email/user-management-notifications";

import { cascadeProducerRemoval } from "./producer-cascade";

import {
  buildAdminUsersListWhere,
  demoteAdminUser,
  listAdminUsers,
  removeAdminUser,
  revokeProducerAccess,
  transferFounderRole,
} from "./service";

describe("listAdminUsers", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns nextCursor when a full page is returned", async () => {
    const rows = Array.from({ length: 25 }, (_, index) => ({
      id: `user-${index}`,
      displayName: `User ${index}`,
      email: `user${index}@example.com`,
      postalCode: null,
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
      roles: [{ role: "member" as const }],
      producerProfile: null,
      _count: { ordersAsMember: 0 },
    }));

    vi.mocked(prisma.person.count).mockResolvedValue(40);
    vi.mocked(prisma.person.findMany).mockResolvedValue(rows as never);

    const result = await listAdminUsers({ status: "active", filter: "all" });

    expect(result.users).toHaveLength(25);
    expect(result.nextCursor).toBe("user-24");
    expect(result.totalCount).toBe(40);
    expect(prisma.person.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        take: 25,
        orderBy: { createdAt: "desc" },
      }),
    );
  });

  it("returns null nextCursor when fewer than limit rows", async () => {
    vi.mocked(prisma.person.count).mockResolvedValue(2);
    vi.mocked(prisma.person.findMany).mockResolvedValue([
      {
        id: "u1",
        displayName: "One",
        email: "one@example.com",
        postalCode: null,
        createdAt: new Date(),
        roles: [{ role: "member" }],
        producerProfile: null,
        _count: { ordersAsMember: 1 },
      },
    ] as never);

    const result = await listAdminUsers({ status: "removed" });

    expect(result.nextCursor).toBeNull();
    expect(result.users).toHaveLength(1);
  });

  it("passes cursor pagination to findMany", async () => {
    vi.mocked(prisma.person.count).mockResolvedValue(50);
    vi.mocked(prisma.person.findMany).mockResolvedValue([] as never);

    await listAdminUsers({
      status: "active",
      filter: "producers",
      cursor: "cursor-id",
      limit: 10,
    });

    expect(prisma.person.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        take: 10,
        skip: 1,
        cursor: { id: "cursor-id" },
      }),
    );
  });
});

describe("buildAdminUsersListWhere", () => {
  it("scopes removed status to removed+ emails", () => {
    const where = buildAdminUsersListWhere({ status: "removed" });
    expect(where).toEqual({
      email: { startsWith: "removed+" },
    });
  });
});

describe("demoteAdminUser", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("blocks demoting the founder (UC-SC-85)", async () => {
    vi.mocked(prisma.$transaction).mockImplementation(async (fn) =>
      fn({
        person: {
          findUnique: vi.fn().mockResolvedValue({
            id: "f1",
            email: "f@example.com",
            roles: [{ role: "founder" }, { role: "admin" }, { role: "member" }],
          }),
        },
        role: { deleteMany: vi.fn() },
        adminAction: { create: vi.fn() },
        role_findMany: vi.fn(),
      } as never),
    );

    const result = await demoteAdminUser({
      adminId: "a1",
      targetPersonId: "f1",
      reason: "test demote founder",
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.status).toBe(422);
      expect(result.error).toBe("The founder cannot be demoted.");
    }
  });

  it("blocks demoting the last admin (UC-SC-84)", async () => {
    vi.mocked(prisma.$transaction).mockImplementation(async (fn) => {
      const tx = {
        person: {
          findUnique: vi.fn().mockResolvedValue({
            id: "a1",
            email: "a@example.com",
            roles: [{ role: "admin" }, { role: "member" }],
          }),
        },
        role: {
          findMany: vi.fn().mockResolvedValue([
            {
              personId: "a1",
              person: { email: "a@example.com" },
            },
          ]),
          deleteMany: vi.fn(),
        },
        adminAction: { create: vi.fn() },
      };
      return fn(tx as never);
    });

    const result = await demoteAdminUser({
      adminId: "a1",
      targetPersonId: "a1",
      reason: "last admin demote",
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain("Cannot demote the last admin");
    }
  });
});

describe("revokeProducerAccess", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("blocks revoking producer from the founder", async () => {
    vi.mocked(prisma.$transaction).mockImplementation(async (fn) => {
      const tx = {
        person: {
          findUnique: vi.fn().mockResolvedValue({
            id: "f1",
            email: "f@example.com",
            roles: [
              { role: "founder" },
              { role: "producer" },
              { role: "member" },
            ],
          }),
        },
        role: { deleteMany: vi.fn() },
        adminAction: { create: vi.fn() },
      };
      return fn(tx as never);
    });

    const result = await revokeProducerAccess({
      adminId: "a1",
      targetPersonId: "f1",
      reason: "revoke founder producer",
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toBe(
        "The founder cannot have producer access revoked separately.",
      );
    }
    expect(cascadeProducerRemoval).not.toHaveBeenCalled();
  });

  it("cascades and emails on successful revoke", async () => {
    const deleteMany = vi.fn();
    const adminActionCreate = vi.fn();

    vi.mocked(prisma.$transaction).mockImplementation(async (fn) => {
      const tx = {
        person: {
          findUnique: vi.fn().mockResolvedValue({
            id: "p1",
            email: "prod@example.com",
            roles: [{ role: "producer" }, { role: "member" }],
          }),
        },
        role: { deleteMany },
        adminAction: { create: adminActionCreate },
      };
      return fn(tx as never);
    });

    const result = await revokeProducerAccess({
      adminId: "a1",
      targetPersonId: "p1",
      reason: "policy violation on listings",
    });

    expect(result.ok).toBe(true);
    expect(cascadeProducerRemoval).toHaveBeenCalled();
    expect(deleteMany).toHaveBeenCalledWith({
      where: { personId: "p1", role: "producer" },
    });
    expect(adminActionCreate).toHaveBeenCalled();
    expect(dispatchProducerRevokedEmail).toHaveBeenCalledWith({
      email: "prod@example.com",
      reason: "policy violation on listings",
    });
  });
});

describe("removeAdminUser", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("blocks founder self-removal with specific message (UC-SC-86)", async () => {
    vi.mocked(prisma.person.findUnique).mockResolvedValue({
      id: "f1",
      roles: [{ role: "founder" }],
    } as never);

    const result = await removeAdminUser({
      adminId: "f1",
      targetPersonId: "f1",
      reason: "remove myself",
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain("Transfer the founder role");
    }
  });

  it("blocks removing the founder by another admin", async () => {
    vi.mocked(prisma.$transaction).mockImplementation(async (fn) => {
      const tx = {
        person: {
          findUnique: vi.fn().mockResolvedValue({
            id: "f1",
            email: "f@example.com",
            roles: [{ role: "founder" }, { role: "member" }],
          }),
          update: vi.fn(),
        },
        role: { deleteMany: vi.fn() },
        adminAction: { create: vi.fn() },
      };
      return fn(tx as never);
    });

    const result = await removeAdminUser({
      adminId: "a1",
      targetPersonId: "f1",
      reason: "remove founder account",
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toBe("The founder cannot be removed.");
    }
  });
});

describe("transferFounderRole", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("requires second confirmation", async () => {
    const result = await transferFounderRole({
      founderId: "f1",
      targetPersonId: "a2",
      reason: "stepping down now",
      confirmed: false,
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain("confirmation");
    }
  });

  it("emails both parties on successful transfer", async () => {
    vi.mocked(prisma.$transaction).mockImplementation(async (fn) => {
      const tx = {
        person: {
          findUnique: vi.fn().mockImplementation(async (args: { where: { id: string } }) => {
            if (args.where.id === "f1") {
              return {
                id: "f1",
                email: "founder@example.com",
                roles: [{ role: "founder" }, { role: "admin" }],
              };
            }
            return {
              id: "a2",
              email: "admin2@example.com",
              roles: [{ role: "admin" }],
            };
          }),
        },
        role: {
          deleteMany: vi.fn(),
          create: vi.fn(),
        },
        adminAction: { create: vi.fn() },
      };
      return fn(tx as never);
    });

    const result = await transferFounderRole({
      founderId: "f1",
      targetPersonId: "a2",
      reason: "Retiring from founder duties",
      confirmed: true,
    });

    expect(result.ok).toBe(true);
    expect(dispatchFounderTransferEmails).toHaveBeenCalledWith({
      previousFounderEmail: "founder@example.com",
      newFounderEmail: "admin2@example.com",
      reason: "Retiring from founder duties",
    });
    expect(dispatchPersonRemovedEmail).not.toHaveBeenCalled();
  });
});