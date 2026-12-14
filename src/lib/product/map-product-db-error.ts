import { Prisma } from "@prisma/client";

import { isProductionRuntime } from "@/lib/runtime-env";

/** Map Prisma failures that usually mean a missing migration (e.g. ProductStatus draft). */
export function mapProductPersistenceError(error: unknown): {
  status: number;
  message: string;
} | null {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError)) {
    return null;
  }
  if (error.code === "P2021") {
    return {
      status: 503,
      message: isProductionRuntime()
        ? "Could not save product"
        : "Database is missing tables — run prisma migrate deploy",
    };
  }
  const msg = error.message.toLowerCase();
  if (
    error.code === "P2003" ||
    msg.includes("invalid input value for enum") ||
    (msg.includes("productstatus") && msg.includes("draft"))
  ) {
    return {
      status: 503,
      message: isProductionRuntime()
        ? "Could not save product"
        : "Database is missing the product draft status — run prisma migrate deploy",
    };
  }
  return null;
}