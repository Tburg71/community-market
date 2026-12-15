import type { ProblemReportStatus } from "@prisma/client";

import {
  type AdminPaginatedResult,
  adminListNextPageCursor,
  adminListTakeForPage,
  normalizeAdminListLimit,
  parseAdminListPageCursor,
} from "@/lib/admin/pagination";
import { prisma } from "@/lib/db";
import { parseImageVariantUrls } from "@/lib/media/image-variants";
import { primaryQrImageUrl } from "@/lib/payment-qr/qr-image-url";

export type AdminProblemReportScreenshot = {
  uploadId: string;
  thumbUrl: string;
  viewUrl: string;
};

export type AdminProblemReportListItem = {
  id: string;
  title: string;
  description: string;
  pageUrl: string | null;
  userAgent: string | null;
  status: ProblemReportStatus;
  adminNote: string | null;
  screenshot: AdminProblemReportScreenshot | null;
  createdAt: string;
  updatedAt: string;
  submitter: {
    id: string;
    displayName: string;
    email: string;
  };
};

function mapScreenshot(
  upload: {
    id: string;
    processedUrl: string | null;
    sourceUrl: string;
  } | null,
): AdminProblemReportScreenshot | null {
  if (!upload) return null;
  const variants = parseImageVariantUrls(upload.processedUrl);
  const viewUrl = primaryQrImageUrl(upload.processedUrl, upload.sourceUrl);
  const thumbUrl = variants?.thumb ?? variants?.card ?? viewUrl;
  return {
    uploadId: upload.id,
    thumbUrl,
    viewUrl,
  };
}

function mapAdminProblemReportRow(row: {
  id: string;
  title: string;
  description: string;
  pageUrl: string | null;
  userAgent: string | null;
  status: ProblemReportStatus;
  adminNote: string | null;
  createdAt: Date;
  updatedAt: Date;
  person: { id: string; displayName: string; email: string };
  screenshotMediaUpload: {
    id: string;
    processedUrl: string | null;
    sourceUrl: string;
  } | null;
}): AdminProblemReportListItem {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    pageUrl: row.pageUrl,
    userAgent: row.userAgent,
    status: row.status,
    adminNote: row.adminNote,
    screenshot: mapScreenshot(row.screenshotMediaUpload),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    submitter: {
      id: row.person.id,
      displayName: row.person.displayName,
      email: row.person.email,
    },
  };
}

const personSelect = {
  id: true,
  displayName: true,
  email: true,
} as const;

export async function listAdminProblemReports(input: {
  status?: ProblemReportStatus;
  limit?: number;
  cursor?: string;
}): Promise<AdminPaginatedResult<AdminProblemReportListItem>> {
  const pageSize = normalizeAdminListLimit(input.limit);
  const pageIndex = parseAdminListPageCursor(input.cursor);
  const take = adminListTakeForPage(pageIndex, pageSize);

  const rows = await prisma.problemReport.findMany({
    where: input.status ? { status: input.status } : undefined,
    include: {
      person: { select: personSelect },
      screenshotMediaUpload: {
        select: { id: true, processedUrl: true, sourceUrl: true },
      },
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: take + 1,
  });

  const hasMore = rows.length > take;
  const pageRows = rows.slice(0, take);

  return {
    items: pageRows.map(mapAdminProblemReportRow),
    nextCursor: adminListNextPageCursor(pageIndex, hasMore),
  };
}

export async function getAdminProblemReport(
  reportId: string,
): Promise<AdminProblemReportListItem | null> {
  const row = await prisma.problemReport.findUnique({
    where: { id: reportId },
    include: {
      person: { select: personSelect },
      screenshotMediaUpload: {
        select: { id: true, processedUrl: true, sourceUrl: true },
      },
    },
  });

  if (!row) return null;

  return mapAdminProblemReportRow(row);
}