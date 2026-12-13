import type { Prisma, ProducerApplicationStatus, RoleKind } from "@prisma/client";

import { prisma } from "@/lib/db";
import {
  dispatchFounderTransferEmails,
  dispatchPersonRemovedEmail,
  dispatchProducerRevokedEmail,
} from "@/lib/email/user-management-notifications";
import { notifyNextProvisionalBidWinner } from "@/lib/auction/bid-close-notifications";
import { hashPassword } from "@/lib/password";

import {
  FOUNDER_DEMOTE_MESSAGE,
  FOUNDER_REMOVE_MESSAGE,
  FOUNDER_REVOKE_PRODUCER_MESSAGE,
  FOUNDER_SELF_REMOVE_MESSAGE,
  isRemovedPerson,
  LAST_ADMIN_DEMOTE_MESSAGE,
  removedPersonEmail,
  removedPhoneE164,
  REMOVED_MEMBER_DISPLAY_NAME,
} from "./constants";
import { cascadeMemberRemoval } from "./member-cascade";
import { cascadeProducerRemoval } from "./producer-cascade";
import {
  countActiveAdminCapable,
  personHasRole,
} from "./roles";
import { validateAdminReason } from "./validate";

export type ServiceError = { ok: false; status: number; error: string };
export type ServiceOk<T> = { ok: true; data: T };

export type UserDirectoryRow = {
  id: string;
  displayName: string;
  email: string;
  postalCode: string | null;
  roles: RoleKind[];
  createdAt: Date;
  removed: boolean;
  producerSlug: string | null;
  orderCountAsMember: number;
};

export type ListUsersFilter = "all" | "members" | "producers";
export type ListUsersStatus = "active" | "removed";

export const ADMIN_USERS_DIRECTORY_PAGE_SIZE = 25;

export type ListAdminUsersInput = {
  search?: string;
  filter?: ListUsersFilter;
  status?: ListUsersStatus;
  cursor?: string;
  limit?: number;
};

export type ListAdminUsersResult = {
  users: UserDirectoryRow[];
  nextCursor: string | null;
  totalCount: number;
};

export function buildAdminUsersListWhere(input: {
  search?: string;
  filter?: ListUsersFilter;
  status?: ListUsersStatus;
}): Prisma.PersonWhereInput {
  const search = input.search?.trim().toLowerCase();
  const filter = input.filter ?? "all";
  const status = input.status ?? "active";

  return {
    ...(search
      ? {
          OR: [
            { displayName: { contains: search, mode: "insensitive" } },
            { email: { contains: search, mode: "insensitive" } },
            { phoneE164: { contains: search } },
          ],
        }
      : {}),
    ...(status === "removed"
      ? {
          email: { startsWith: "removed+" },
        }
      : {
          roles: { some: { role: "member" } },
        }),
    ...(filter === "members"
      ? {
          roles: { some: { role: "member" } },
          NOT: { roles: { some: { role: "producer" } } },
        }
      : {}),
    ...(filter === "producers"
      ? { roles: { some: { role: "producer" } } }
      : {}),
  };
}

function mapUserDirectoryRow(row: {
  id: string;
  displayName: string;
  email: string;
  postalCode: string | null;
  createdAt: Date;
  roles: Array<{ role: RoleKind }>;
  producerProfile: { slug: string } | null;
  _count: { ordersAsMember: number };
}): UserDirectoryRow {
  return {
    id: row.id,
    displayName: row.displayName,
    email: row.email,
    postalCode: row.postalCode,
    roles: row.roles.map((r) => r.role),
    createdAt: row.createdAt,
    removed: isRemovedPerson(row),
    producerSlug: row.producerProfile?.slug ?? null,
    orderCountAsMember: row._count.ordersAsMember,
  };
}

export async function listAdminUsers(
  input: ListAdminUsersInput,
): Promise<ListAdminUsersResult> {
  const limit = Math.min(
    Math.max(input.limit ?? ADMIN_USERS_DIRECTORY_PAGE_SIZE, 1),
    50,
  );
  const where = buildAdminUsersListWhere(input);

  const [totalCount, rows] = await Promise.all([
    prisma.person.count({ where }),
    prisma.person.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: limit,
      ...(input.cursor
        ? {
            skip: 1,
            cursor: { id: input.cursor },
          }
        : {}),
      include: {
        roles: { select: { role: true } },
        producerProfile: { select: { slug: true } },
        _count: { select: { ordersAsMember: true } },
      },
    }),
  ]);

  const users = rows.map(mapUserDirectoryRow);
  const nextCursor =
    users.length === limit ? (users[users.length - 1]?.id ?? null) : null;

  return { users, nextCursor, totalCount };
}

export type AdminUserDetail = {
  id: string;
  displayName: string;
  email: string;
  phoneE164: string;
  postalCode: string | null;
  roles: RoleKind[];
  createdAt: Date;
  removed: boolean;
  producerSlug: string | null;
  producerProductCount: number;
  producerActiveBatchCount: number;
  pickupLocationCount: number;
  skillsWantedCount: number;
  recentAdminActions: Array<{
    id: string;
    action: string;
    reason: string;
    createdAt: Date;
    adminDisplayName: string;
  }>;
  latestProducerApplication: {
    status: ProducerApplicationStatus;
    createdAt: Date;
    decidedAt: Date | null;
    note: string | null;
  } | null;
};

export async function getAdminUserDetail(
  personId: string,
): Promise<AdminUserDetail | null> {
  const person = await prisma.person.findUnique({
    where: { id: personId },
    include: {
      roles: { select: { role: true } },
      producerProfile: { select: { slug: true } },
      products: { select: { id: true } },
      pickupLocations: { where: { status: "active" } },
      skillsWanted: { where: { status: "active" } },
    },
  });

  if (!person) return null;

  let producerActiveBatchCount = 0;
  if (person.products.length > 0) {
    producerActiveBatchCount = await prisma.batch.count({
      where: {
        productId: { in: person.products.map((p) => p.id) },
        status: { in: ["scheduled", "open", "closed", "ready"] },
      },
    });
  }

  const recentAdminActions = await prisma.adminAction.findMany({
    where: { targetPersonId: personId },
    orderBy: { createdAt: "desc" },
    take: 10,
    include: {
      admin: { select: { displayName: true } },
    },
  });

  const latestProducerApplication =
    await prisma.producerApplication.findFirst({
      where: { personId },
      orderBy: { createdAt: "desc" },
      select: {
        status: true,
        createdAt: true,
        decidedAt: true,
        note: true,
      },
    });

  return {
    id: person.id,
    displayName: person.displayName,
    email: person.email,
    phoneE164: person.phoneE164,
    postalCode: person.postalCode,
    roles: person.roles.map((r) => r.role),
    createdAt: person.createdAt,
    removed: isRemovedPerson(person),
    producerSlug: person.producerProfile?.slug ?? null,
    producerProductCount: person.products.length,
    producerActiveBatchCount,
    pickupLocationCount: person.pickupLocations.length,
    skillsWantedCount: person.skillsWanted.length,
    recentAdminActions: recentAdminActions.map((row) => ({
      id: row.id,
      action: row.action,
      reason: row.reason,
      createdAt: row.createdAt,
      adminDisplayName: row.admin.displayName,
    })),
    latestProducerApplication,
  };
}

export async function removeAdminUser(input: {
  adminId: string;
  targetPersonId: string;
  reason: string;
}): Promise<ServiceOk<{ personId: string }> | ServiceError> {
  const reasonError = validateAdminReason(input.reason);
  if (reasonError) {
    return { ok: false, status: 422, error: reasonError };
  }

  if (input.adminId === input.targetPersonId) {
    const self = await prisma.person.findUnique({
      where: { id: input.targetPersonId },
      include: { roles: { select: { role: true } } },
    });
    if (self && personHasRole(self.roles, "founder")) {
      return { ok: false, status: 422, error: FOUNDER_SELF_REMOVE_MESSAGE };
    }
  }

  const now = new Date();

  const txResult = await prisma.$transaction(async (tx) => {
    const target = await tx.person.findUnique({
      where: { id: input.targetPersonId },
      include: { roles: { select: { role: true } } },
    });

    if (!target) return { kind: "not_found" as const };
    if (isRemovedPerson(target)) {
      return { kind: "already_removed" as const };
    }
    if (personHasRole(target.roles, "founder")) {
      return { kind: "founder" as const };
    }

    const notifyEmail = target.email;
    const isProducer = personHasRole(target.roles, "producer");

    const memberCascade = await cascadeMemberRemoval(tx, target.id, now);
    let producerCascade = null;
    if (isProducer) {
      producerCascade = await cascadeProducerRemoval(tx, target.id, now);
    }

    const invalidatedPassword = await hashPassword(
      `removed-${target.id}-${Date.now()}`,
    );

    await tx.person.update({
      where: { id: target.id },
      data: {
        displayName: REMOVED_MEMBER_DISPLAY_NAME,
        email: removedPersonEmail(target.id),
        phoneE164: removedPhoneE164(target.id),
        passwordHash: invalidatedPassword,
        postalCode: null,
        smsOptIn: false,
      },
    });

    await tx.role.deleteMany({ where: { personId: target.id } });

    await tx.adminAction.create({
      data: {
        adminId: input.adminId,
        action: "person_sanction",
        targetPersonId: target.id,
        targetEntityType: "person",
        targetEntityId: target.id,
        reason: `Removed account: ${input.reason.trim()}`,
      },
    });

    return {
      kind: "ok" as const,
      email: notifyEmail,
      memberCascade,
      producerCascade,
    };
  });

  if (txResult.kind === "not_found") {
    return { ok: false, status: 404, error: "User not found" };
  }
  if (txResult.kind === "already_removed") {
    return { ok: false, status: 409, error: "User is already removed" };
  }
  if (txResult.kind === "founder") {
    return { ok: false, status: 422, error: FOUNDER_REMOVE_MESSAGE };
  }

  for (const promo of txResult.memberCascade.bidPromotions) {
    await notifyNextProvisionalBidWinner(promo);
  }

  await dispatchPersonRemovedEmail({
    email: txResult.email,
    reason: input.reason,
  });

  return { ok: true, data: { personId: input.targetPersonId } };
}

export async function revokeProducerAccess(input: {
  adminId: string;
  targetPersonId: string;
  reason: string;
}): Promise<ServiceOk<{ personId: string }> | ServiceError> {
  const reasonError = validateAdminReason(input.reason);
  if (reasonError) {
    return { ok: false, status: 422, error: reasonError };
  }

  const now = new Date();

  const txResult = await prisma.$transaction(async (tx) => {
    const target = await tx.person.findUnique({
      where: { id: input.targetPersonId },
      include: { roles: { select: { role: true } } },
    });

    if (!target) return { kind: "not_found" as const };
    if (isRemovedPerson(target)) {
      return { kind: "removed" as const };
    }
    if (personHasRole(target.roles, "founder")) {
      return { kind: "founder" as const };
    }
    if (!personHasRole(target.roles, "producer")) {
      return { kind: "not_producer" as const };
    }

    await cascadeProducerRemoval(tx, target.id, now);

    await tx.role.deleteMany({
      where: { personId: target.id, role: "producer" },
    });

    await tx.adminAction.create({
      data: {
        adminId: input.adminId,
        action: "role_change",
        targetPersonId: target.id,
        targetEntityType: "person",
        targetEntityId: target.id,
        reason: `Revoke producer: ${input.reason.trim()}`,
      },
    });

    return { kind: "ok" as const, email: target.email };
  });

  if (txResult.kind === "not_found") {
    return { ok: false, status: 404, error: "User not found" };
  }
  if (txResult.kind === "removed") {
    return {
      ok: false,
      status: 409,
      error: "Cannot revoke producer for a removed user",
    };
  }
  if (txResult.kind === "founder") {
    return { ok: false, status: 422, error: FOUNDER_REVOKE_PRODUCER_MESSAGE };
  }
  if (txResult.kind === "not_producer") {
    return { ok: false, status: 409, error: "User is not a producer" };
  }

  await dispatchProducerRevokedEmail({
    email: txResult.email,
    reason: input.reason,
  });

  return { ok: true, data: { personId: input.targetPersonId } };
}

export async function promoteAdminUser(input: {
  adminId: string;
  targetPersonId: string;
  reason: string;
}): Promise<ServiceOk<{ personId: string }> | ServiceError> {
  const reasonError = validateAdminReason(input.reason);
  if (reasonError) {
    return { ok: false, status: 422, error: reasonError };
  }

  const result = await prisma.$transaction(async (tx) => {
    const target = await tx.person.findUnique({
      where: { id: input.targetPersonId },
      include: { roles: { select: { role: true } } },
    });
    if (!target) return { kind: "not_found" as const };
    if (isRemovedPerson(target)) {
      return { kind: "removed" as const };
    }
    if (
      personHasRole(target.roles, "admin") ||
      personHasRole(target.roles, "founder")
    ) {
      return { kind: "already_admin" as const };
    }

    await tx.role.create({
      data: { personId: target.id, role: "admin" },
    });

    await tx.adminAction.create({
      data: {
        adminId: input.adminId,
        action: "role_change",
        targetPersonId: target.id,
        targetEntityType: "person",
        targetEntityId: target.id,
        reason: `Promoted to admin: ${input.reason.trim()}`,
      },
    });

    return { kind: "ok" as const };
  });

  if (result.kind === "not_found") {
    return { ok: false, status: 404, error: "User not found" };
  }
  if (result.kind === "removed") {
    return { ok: false, status: 409, error: "Cannot promote a removed user" };
  }
  if (result.kind === "already_admin") {
    return { ok: false, status: 409, error: "User is already an admin" };
  }

  return { ok: true, data: { personId: input.targetPersonId } };
}

export async function demoteAdminUser(input: {
  adminId: string;
  targetPersonId: string;
  reason: string;
}): Promise<ServiceOk<{ personId: string }> | ServiceError> {
  const reasonError = validateAdminReason(input.reason);
  if (reasonError) {
    return { ok: false, status: 422, error: reasonError };
  }

  const result = await prisma.$transaction(async (tx) => {
    const target = await tx.person.findUnique({
      where: { id: input.targetPersonId },
      include: { roles: { select: { role: true } } },
    });
    if (!target) return { kind: "not_found" as const };
    if (isRemovedPerson(target)) {
      return { kind: "removed" as const };
    }
    if (personHasRole(target.roles, "founder")) {
      return { kind: "founder" as const };
    }
    if (!personHasRole(target.roles, "admin")) {
      return { kind: "not_admin" as const };
    }

    const adminCount = await countActiveAdminCapable(tx);
    if (adminCount <= 1) {
      return { kind: "last_admin" as const };
    }

    await tx.role.deleteMany({
      where: { personId: target.id, role: "admin" },
    });

    await tx.adminAction.create({
      data: {
        adminId: input.adminId,
        action: "role_change",
        targetPersonId: target.id,
        targetEntityType: "person",
        targetEntityId: target.id,
        reason: `Demoted from admin: ${input.reason.trim()}`,
      },
    });

    return { kind: "ok" as const };
  });

  if (result.kind === "not_found") {
    return { ok: false, status: 404, error: "User not found" };
  }
  if (result.kind === "removed") {
    return { ok: false, status: 409, error: "Cannot demote a removed user" };
  }
  if (result.kind === "founder") {
    return { ok: false, status: 422, error: FOUNDER_DEMOTE_MESSAGE };
  }
  if (result.kind === "not_admin") {
    return { ok: false, status: 409, error: "User is not an admin" };
  }
  if (result.kind === "last_admin") {
    return { ok: false, status: 422, error: LAST_ADMIN_DEMOTE_MESSAGE };
  }

  return { ok: true, data: { personId: input.targetPersonId } };
}

export async function listFounderTransferCandidates(): Promise<
  Array<{ id: string; displayName: string; email: string }>
> {
  const rows = await prisma.person.findMany({
    where: {
      roles: { some: { role: "admin" } },
      NOT: { roles: { some: { role: "founder" } } },
      email: { not: { startsWith: "removed+" } },
    },
    orderBy: { displayName: "asc" },
    select: {
      id: true,
      displayName: true,
      email: true,
    },
  });
  return rows;
}

export async function transferFounderRole(input: {
  founderId: string;
  targetPersonId: string;
  reason: string;
  confirmed: boolean;
}): Promise<ServiceOk<{ newFounderId: string }> | ServiceError> {
  if (!input.confirmed) {
    return {
      ok: false,
      status: 422,
      error: "Second confirmation is required",
    };
  }

  const reasonError = validateAdminReason(input.reason);
  if (reasonError) {
    return { ok: false, status: 422, error: reasonError };
  }

  if (input.founderId === input.targetPersonId) {
    return { ok: false, status: 422, error: "Select a different admin" };
  }

  const result = await prisma.$transaction(async (tx) => {
    const founder = await tx.person.findUnique({
      where: { id: input.founderId },
      include: { roles: { select: { role: true } } },
    });
    if (!founder || !personHasRole(founder.roles, "founder")) {
      return { kind: "not_founder" as const };
    }

    const target = await tx.person.findUnique({
      where: { id: input.targetPersonId },
      include: { roles: { select: { role: true } } },
    });
    if (!target || isRemovedPerson(target)) {
      return { kind: "target_invalid" as const };
    }
    if (!personHasRole(target.roles, "admin")) {
      return { kind: "target_not_admin" as const };
    }
    if (personHasRole(target.roles, "founder")) {
      return { kind: "target_already_founder" as const };
    }

    await tx.role.deleteMany({
      where: { personId: founder.id, role: "founder" },
    });
    if (!personHasRole(founder.roles, "admin")) {
      await tx.role.create({
        data: { personId: founder.id, role: "admin" },
      });
    }

    await tx.role.create({
      data: { personId: target.id, role: "founder" },
    });

    await tx.adminAction.create({
      data: {
        adminId: input.founderId,
        action: "founder_transfer",
        targetPersonId: target.id,
        targetEntityType: "person",
        targetEntityId: target.id,
        reason: input.reason.trim(),
      },
    });

    return {
      kind: "ok" as const,
      previousFounderEmail: founder.email,
      newFounderEmail: target.email,
    };
  });

  if (result.kind === "not_founder") {
    return { ok: false, status: 403, error: "Only the founder can transfer the role" };
  }
  if (result.kind === "target_invalid") {
    return { ok: false, status: 404, error: "Target admin not found" };
  }
  if (result.kind === "target_not_admin") {
    return {
      ok: false,
      status: 422,
      error: "The new founder must already be an admin",
    };
  }
  if (result.kind === "target_already_founder") {
    return { ok: false, status: 409, error: "Target is already the founder" };
  }

  await dispatchFounderTransferEmails({
    previousFounderEmail: result.previousFounderEmail,
    newFounderEmail: result.newFounderEmail,
    reason: input.reason,
  });

  return { ok: true, data: { newFounderId: input.targetPersonId } };
}