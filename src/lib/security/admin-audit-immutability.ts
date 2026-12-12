import fs from "node:fs";
import path from "node:path";

/**
 * Admin audit log rows are append-only (T10.3). No API route may mutate or delete them.
 */
export function listAdminAuditMutationRouteViolations(apiRoot: string): string[] {
  const violations: string[] = [];
  const stack = [apiRoot];

  while (stack.length > 0) {
    const dir = stack.pop();
    if (!dir) continue;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        stack.push(full);
        continue;
      }
      if (!entry.name.endsWith("route.ts")) continue;
      const rel = path.relative(apiRoot, full);
      const lower = rel.toLowerCase();
      if (!lower.includes("audit") && !lower.includes("admin-action")) {
        continue;
      }
      if (lower.includes("remove") || lower.includes("delete")) {
        violations.push(rel);
      }
    }
  }

  return violations.sort();
}

const ADMIN_ACTION_MUTATION = /\badminAction\.(update|updateMany|delete|deleteMany)\b/;

export function findAdminActionOrmMutations(source: string): string[] {
  const hits: string[] = [];
  if (ADMIN_ACTION_MUTATION.test(source)) {
    hits.push("orm-mutation");
  }
  return hits;
}

export function scanTreeForAdminActionOrmMutations(root: string): string[] {
  const violations: string[] = [];
  const stack = [root];

  while (stack.length > 0) {
    const dir = stack.pop();
    if (!dir) continue;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (
          entry.name === "node_modules" ||
          entry.name === ".next" ||
          entry.name === "security"
        ) {
          continue;
        }
        stack.push(full);
        continue;
      }
      if (!full.endsWith(".ts") && !full.endsWith(".tsx")) continue;
      const source = fs.readFileSync(full, "utf8");
      const hits = findAdminActionOrmMutations(source);
      if (hits.length > 0) {
        violations.push(path.relative(root, full));
      }
    }
  }

  return violations.sort();
}