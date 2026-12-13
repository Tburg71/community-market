import { Prisma } from "@prisma/client";
import { afterEach, describe, expect, it, vi } from "vitest";

import { logApiRouteError } from "@/lib/observability/log-api-route-error";

describe("logApiRouteError", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("logs only error metadata in production", () => {
    vi.stubEnv("NODE_ENV", "production");
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const err = new Error("detailed internal failure");
    logApiRouteError("orders route failed", err);
    expect(spy).toHaveBeenCalledWith("orders route failed", {
      errorName: "Error",
    });
    expect(spy.mock.calls[0]?.[1]).not.toHaveProperty("stack");
  });

  it("logs prisma code without message in production", () => {
    vi.stubEnv("NODE_ENV", "production");
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const err = new Prisma.PrismaClientKnownRequestError("constraint", {
      code: "P2002",
      clientVersion: "test",
    });
    logApiRouteError("db failed", err);
    expect(spy).toHaveBeenCalledWith("db failed", { prismaCode: "P2002" });
  });

  it("logs full error in development", () => {
    vi.stubEnv("NODE_ENV", "development");
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const err = new Error("dev detail");
    logApiRouteError("dev route failed", err);
    expect(spy).toHaveBeenCalledWith("dev route failed", err);
  });
});