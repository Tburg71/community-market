import type { ProducerApplicationStatus } from "@prisma/client";

import { isRemovedPerson } from "@/lib/admin/user-management/constants";
import { prisma } from "@/lib/db";
import {
  dispatchProducerApplicationApprovedEmail,
  dispatchProducerApplicationDeniedEmail,
} from "@/lib/email/producer-application-notifications";
import { hasProducerAccess } from "@/lib/roles";

const NOTE_MAX = 500;
const REASON_MIN = 3;
const REASON_MAX = 2000;

export type ServiceError = { ok: false; status: number; error: string };
export type ServiceOk<T> = { ok: true; data: T };

export type MemberApplicationStatus = {
  status: ProducerApplicationStatus | null;
  note: string | null;
  createdAt: Date | null;
  decidedAt: Date | null;
  canSubmit: boolean;
  blockReason: string | null;
};

function trimNote(note: string | undefined | null): string | null {
  if (note == null) return null;
  const trimmed = note.trim();
  return trimmed.length > 0 ? trimmed.slice(0, NOTE_MAX) : null;
}

function validateReason(reason: string): string | null {
  const trimmed = reason.trim();
  if (trimmed.length < REASON_MIN) {
    return `Reason must be at least ${REASON_MIN} characters`;
  }
  if (trimmed.length > REASON_MAX) {
    return `Reason must be at most ${REASON_MAX} characters`;
  }
  return null;
}

export async function getMemberProducerApplicationStatus(
  personId: string,
  roles: string[] | undefined,
): Promise<MemberApplicationStatus> {
  if (hasProducerAccess(roles)) {
    return {
      status: null,
      note: null,
      createdAt: null,
      decidedAt: null,
      canSubmit: false,
      blockReason: "You are already a producer.",
    };
  }

  const applications = await prisma.producerApplication.findMany({
    where: { personId },
    orderBy: { createdAt: "desc" },
    take: 5,
  });

  const pending = applications.find((a) => a.status === "pending");
  if (pending) {
    return {
      status: "pending",
      note: pending.note,
      createdAt: pending.createdAt,
      decidedAt: pending.decidedAt,
      canSubmit: false,
      blockReason: "You already have a pending application.",
    };
  }

  const denied = applications.find((a) => a.status === "denied");
  if (denied) {
    return {
      status: "denied",
      note: denied.note,
      createdAt: denied.createdAt,
      decidedAt: denied.decidedAt,
      canSubmit: false,
      blockReason:
        "Your previous application was denied. Contact the founder to appeal — you cannot submit a new request here.",
    };
  }

  return {
    status: null,
    note: null,
    createdAt: null,
    decidedAt: null,
    canSubmit: true,
    blockReason: null,
  };
}

export async function submitProducerApplication(
  personId: string,
  roles: string[] | undefined,
  noteInput: string | undefined,
): Promise<ServiceOk<{ applicationId: string }> | ServiceError> {
  const eligibility = await getMemberProducerApplicationStatus(personId, roles);
  if (!eligibility.canSubmit) {
    return {
      ok: false,
      status: 409,
      error: eligibility.blockReason ?? "Cannot submit application",
    };
  }

  const note = trimNote(noteInput);
  if (note && note.length > NOTE_MAX) {
    return { ok: false, status: 422, error: "Note is too long" };
  }

  const created = await prisma.producerApplication.create({
    data: {
      personId,
      note,
      status: "pending",
    },
    select: { id: true },
  });

  return { ok: true, data: { applicationId: created.id } };
}

export type PendingProducerApplicationRow = {
  id: string;
  personId: string;
  displayName: string;
  email: string;
  postalCode: string | null;
  note: string | null;
  createdAt: Date;
};

export async function listPendingProducerApplications(): Promise<
  PendingProducerApplicationRow[]
> {
  const rows = await prisma.producerApplication.findMany({
    where: { status: "pending" },
    orderBy: { createdAt: "asc" },
    include: {
      person: {
        select: {
          id: true,
          displayName: true,
          email: true,
          postalCode: true,
        },
      },
    },
  });

  return rows.map((row) => ({
    id: row.id,
    personId: row.person.id,
    displayName: row.person.displayName,
    email: row.person.email,
    postalCode: row.person.postalCode,
    note: row.note,
    createdAt: row.createdAt,
  }));
}

export type ProducerApplicationDecision = "approved" | "denied";

export async function decideProducerApplication(input: {
  adminId: string;
  applicationId: string;
  decision: ProducerApplicationDecision;
  reason: string;
}): Promise<ServiceOk<{ personId: string }> | ServiceError> {
  const reasonError = validateReason(input.reason);
  if (reasonError) {
    return { ok: false, status: 422, error: reasonError };
  }

  const result = await prisma.$transaction(async (tx) => {
    const application = await tx.producerApplication.findUnique({
      where: { id: input.applicationId },
      include: {
        person: {
          select: {
            id: true,
            email: true,
            displayName: true,
            roles: { select: { role: true } },
          },
        },
      },
    });

    if (!application) {
      return { kind: "not_found" as const };
    }
    if (application.status !== "pending") {
      return { kind: "not_pending" as const };
    }

    const now = new Date();
    const status: ProducerApplicationStatus =
      input.decision === "approved" ? "approved" : "denied";

    await tx.producerApplication.update({
      where: { id: application.id },
      data: {
        status,
        decidedAt: now,
      },
    });

    await tx.adminAction.create({
      data: {
        adminId: input.adminId,
        action: "producer_request_decision",
        targetPersonId: application.personId,
        targetEntityType: "person",
        targetEntityId: application.personId,
        reason: `${input.decision === "approved" ? "Approved" : "Denied"} producer application: ${input.reason.trim()}`,
      },
    });

    if (input.decision === "approved") {
      const alreadyProducer = application.person.roles.some(
        (r) => r.role === "producer",
      );
      if (!alreadyProducer) {
        await tx.role.create({
          data: {
            personId: application.personId,
            role: "producer",
          },
        });
      }
      await tx.producerOnboarding.upsert({
        where: { producerId: application.personId },
        create: { producerId: application.personId },
        update: {},
      });
    }

    return {
      kind: "ok" as const,
      personId: application.personId,
      email: application.person.email,
      decision: input.decision,
    };
  });

  if (result.kind === "not_found") {
    return { ok: false, status: 404, error: "Application not found" };
  }
  if (result.kind === "not_pending") {
    return {
      ok: false,
      status: 409,
      error: "Application is no longer pending",
    };
  }

  if (result.decision === "approved") {
    await dispatchProducerApplicationApprovedEmail({
      applicantId: result.personId,
      email: result.email,
    });
  } else {
    await dispatchProducerApplicationDeniedEmail({
      applicantId: result.personId,
      email: result.email,
      reason: input.reason,
    });
  }

  return { ok: true, data: { personId: result.personId } };
}

export async function grantProducerAccess(input: {
  adminId: string;
  personId: string;
  reason: string;
}): Promise<ServiceOk<{ personId: string }> | ServiceError> {
  const reasonError = validateReason(input.reason);
  if (reasonError) {
    return { ok: false, status: 422, error: reasonError };
  }

  const result = await prisma.$transaction(async (tx) => {
    const person = await tx.person.findUnique({
      where: { id: input.personId },
      include: { roles: { select: { role: true } } },
    });

    if (!person) {
      return { kind: "not_found" as const };
    }
    if (isRemovedPerson(person)) {
      return { kind: "removed" as const };
    }
    if (person.roles.some((r) => r.role === "producer")) {
      return { kind: "already_producer" as const };
    }

    const now = new Date();

    const pending = await tx.producerApplication.findFirst({
      where: { personId: input.personId, status: "pending" },
      orderBy: { createdAt: "desc" },
    });
    if (pending) {
      await tx.producerApplication.update({
        where: { id: pending.id },
        data: { status: "approved", decidedAt: now },
      });
    } else {
      const denied = await tx.producerApplication.findFirst({
        where: { personId: input.personId, status: "denied" },
        orderBy: { decidedAt: "desc" },
      });
      if (denied) {
        await tx.producerApplication.update({
          where: { id: denied.id },
          data: { status: "approved", decidedAt: now },
        });
      }
    }

    await tx.role.create({
      data: {
        personId: input.personId,
        role: "producer",
      },
    });

    await tx.producerOnboarding.upsert({
      where: { producerId: input.personId },
      create: { producerId: input.personId },
      update: {},
    });

    await tx.adminAction.create({
      data: {
        adminId: input.adminId,
        action: "role_change",
        targetPersonId: input.personId,
        targetEntityType: "person",
        targetEntityId: input.personId,
        reason: `Grant producer: ${input.reason.trim()}`,
      },
    });

    return {
      kind: "ok" as const,
      email: person.email,
    };
  });

  if (result.kind === "not_found") {
    return { ok: false, status: 404, error: "User not found" };
  }
  if (result.kind === "removed") {
    return { ok: false, status: 409, error: "Cannot grant producer to a removed user" };
  }
  if (result.kind === "already_producer") {
    return { ok: false, status: 409, error: "User is already a producer" };
  }

  await dispatchProducerApplicationApprovedEmail({
    applicantId: input.personId,
    email: result.email,
  });

  return { ok: true, data: { personId: input.personId } };
}

export async function loadAllProducerApplicationsForMetrics() {
  return prisma.producerApplication.findMany({
    select: {
      status: true,
      createdAt: true,
      decidedAt: true,
    },
  });
}