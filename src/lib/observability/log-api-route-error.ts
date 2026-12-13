import { Prisma } from "@prisma/client";

import { isProductionRuntime } from "@/lib/runtime-env";

import {
  type SafeErrorContext,
  reportServerError,
} from "@/lib/observability/report-server-error";

function productionErrorMeta(error: unknown): Record<string, string> {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    return { prismaCode: error.code };
  }
  if (error instanceof Error) {
    return { errorName: error.name };
  }
  return { errorKind: "non_error" };
}

/** Logs API route failures without dumping full error objects in production. */
export function logApiRouteError(
  label: string,
  error: unknown,
  context?: SafeErrorContext,
): void {
  reportServerError(error, context);
  if (isProductionRuntime()) {
    console.error(label, productionErrorMeta(error));
    return;
  }
  console.error(label, error);
}