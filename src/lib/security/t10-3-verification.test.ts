import fs from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import {
  listAdminAuditMutationRouteViolations,
  scanTreeForAdminActionOrmMutations,
} from "@/lib/security/admin-audit-immutability";
import { authConfig } from "@/lib/auth.config";
import {
  FORBIDDEN_CLIENT_ENV_NAMES,
  findForbiddenClientEnvReferences,
} from "@/lib/security/client-secret-guard";
import { scanSrcForSensitiveBrowserStorage } from "@/lib/security/local-storage-audit";

const ROOT = process.cwd();

/**
 * T10.3 — security hardening inventory.
 * IDOR behavioral tests for UC-SC-79–95 live beside the services they guard.
 */
const IDOR_COVERAGE: { id: string; testFile: string }[] = [
  { id: "UC-SC-79", testFile: "src/lib/order/order-cancel.test.ts" },
  {
    id: "UC-SC-80",
    testFile: "src/lib/product/patch-product-ownership.test.ts",
  },
  { id: "UC-SC-81", testFile: "src/lib/feedback/service.test.ts" },
  { id: "UC-SC-82", testFile: "src/lib/api/admin-settings-auth.test.ts" },
  { id: "UC-SC-83", testFile: "src/lib/admin/middleware-admin-guard.test.ts" },
  { id: "UC-SC-84", testFile: "src/lib/admin/user-management/service.test.ts" },
  { id: "UC-SC-85", testFile: "src/lib/admin/user-management/service.test.ts" },
  { id: "UC-SC-86", testFile: "src/lib/admin/user-management/service.test.ts" },
  { id: "UC-SC-87", testFile: "src/lib/api/admin-settings-auth.test.ts" },
  { id: "UC-SC-88", testFile: "src/lib/skill-wanted/service.test.ts" },
  { id: "UC-SC-89", testFile: "src/lib/feedback/service.test.ts" },
  { id: "UC-SC-90", testFile: "src/lib/order/confirm-order-receipt.test.ts" },
  {
    id: "UC-SC-91",
    testFile: "src/lib/auction/confirm-win.test.ts",
  },
  {
    id: "UC-SC-92",
    testFile: "src/lib/order/producer-order-service.test.ts",
  },
  { id: "UC-SC-93", testFile: "src/lib/order/mark-order-picked-up.test.ts" },
  {
    id: "UC-SC-94",
    testFile: "src/lib/bid/member-bid-detail-idor.test.ts",
  },
  {
    id: "UC-SC-95",
    testFile: "src/lib/security/t10-3-idor-matrix.test.ts",
  },
];

/** Shallow rows reinforced with route/service matrix in t10-3-idor-matrix.test.ts */
const IDOR_MATRIX_UC_IDS = [
  "UC-SC-79",
  "UC-SC-80",
  "UC-SC-81",
  "UC-SC-82",
  "UC-SC-83",
  "UC-SC-84",
  "UC-SC-85",
  "UC-SC-86",
  "UC-SC-87",
  "UC-SC-88",
  "UC-SC-89",
  "UC-SC-90",
  "UC-SC-91",
  "UC-SC-92",
  "UC-SC-93",
  "UC-SC-94",
  "UC-SC-95",
] as const;

describe("T10.3 security hardening", () => {
  it("session cookies use Secure, HttpOnly, SameSite=Lax", () => {
    const options = authConfig.cookies?.sessionToken?.options;
    expect(options?.httpOnly).toBe(true);
    expect(options?.sameSite).toBe("lax");
    expect(options?.secure).toBe(process.env.NODE_ENV === "production");
  });

  it("OTP flows remain rate-limited (T7.4 / UC-SC-106–107)", () => {
    const otpTest = path.join(ROOT, "src/lib/auth/otp/otp.test.ts");
    expect(fs.existsSync(otpTest)).toBe(true);
    const source = fs.readFileSync(otpTest, "utf8");
    expect(source).toContain("UC-SC-106");
    expect(source).toContain("UC-SC-107");
    const otpSendRoute = path.join(ROOT, "src/app/api/auth/otp/send/route.ts");
    expect(fs.readFileSync(otpSendRoute, "utf8")).toContain("checkOtpSendByIp");
  });

  it("health probe and API error logging hardening (CMC-121)", () => {
    expect(
      fs.existsSync(path.join(ROOT, "src/lib/api/health-probe-auth.ts")),
    ).toBe(true);
    expect(
      fs.existsSync(path.join(ROOT, "src/lib/observability/log-api-route-error.ts")),
    ).toBe(true);
  });

  it("no sensitive data written to localStorage/sessionStorage", () => {
    expect(scanSrcForSensitiveBrowserStorage(path.join(ROOT, "src"))).toEqual(
      [],
    );
  });

  it("no admin audit delete/update API routes or ORM mutations", () => {
    expect(
      listAdminAuditMutationRouteViolations(
        path.join(ROOT, "src/app/api"),
      ),
    ).toEqual([]);
    expect(
      scanTreeForAdminActionOrmMutations(path.join(ROOT, "src")),
    ).toEqual([]);
  });

  it("client components do not reference server-only env vars", () => {
    const clientFiles: string[] = [];
    const stack = [path.join(ROOT, "src")];
    while (stack.length > 0) {
      const dir = stack.pop();
      if (!dir) continue;
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          stack.push(full);
          continue;
        }
        if (!full.endsWith(".tsx") && !full.endsWith(".ts")) continue;
        const source = fs.readFileSync(full, "utf8");
        if (!source.includes('"use client"') && !source.includes("'use client'")) {
          continue;
        }
        const forbidden = findForbiddenClientEnvReferences(source);
        if (forbidden.length > 0) {
          throw new Error(
            `${path.relative(ROOT, full)} references forbidden env: ${forbidden.join(", ")}`,
          );
        }
        clientFiles.push(full);
      }
    }
    expect(clientFiles.length).toBeGreaterThan(0);
    for (const name of FORBIDDEN_CLIENT_ENV_NAMES) {
      expect(name.startsWith("NEXT_PUBLIC")).toBe(false);
    }
  });

  it("documents IDOR constraint test coverage UC-SC-79 through UC-SC-95", () => {
    for (const row of IDOR_COVERAGE) {
      const target = path.join(ROOT, row.testFile);
      expect(fs.existsSync(target), row.id).toBe(true);
      if (row.testFile.endsWith(".test.ts")) {
        const source = fs.readFileSync(target, "utf8");
        expect(source, `${row.id} labeled in ${row.testFile}`).toContain(
          row.id,
        );
      }
    }

    const matrixPath = path.join(ROOT, "src/lib/security/t10-3-idor-matrix.test.ts");
    expect(fs.existsSync(matrixPath)).toBe(true);
    const matrixSource = fs.readFileSync(matrixPath, "utf8");
    for (const id of IDOR_MATRIX_UC_IDS) {
      expect(matrixSource, `IDOR matrix includes ${id}`).toContain(id);
    }
  });

  it("middleware applies CSP and HSTS helpers exist", () => {
    const middleware = fs.readFileSync(
      path.join(ROOT, "src/middleware.ts"),
      "utf8",
    );
    expect(middleware).toContain("buildSecurityResponseHeaders");
    expect(middleware).toContain("shouldEnforceHttps");
  });
});