import { Prisma } from "@prisma/client";

import { BatchServiceError } from "./service";

/** Turn unexpected DB constraint failures into producer-facing batch errors. */
export function mapBatchDbError(error: unknown): BatchServiceError | null {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError)) {
    return null;
  }

  if (error.code === "P2003") {
    return new BatchServiceError(
      "This batch is linked to other batches or records. Remove or cancel dependent pickup-day batches first, then try again.",
      422,
    );
  }

  return null;
}