import fs from "node:fs";
import path from "node:path";

const SENSITIVE_STORAGE_PATTERNS = [
  /\blocalStorage\.setItem\s*\(\s*['"`](?:token|auth|password|secret|session)/i,
  /\bsessionStorage\.setItem\s*\(\s*['"`](?:token|auth|password|secret|session)/i,
];

export function findSensitiveBrowserStorageWrites(source: string): number {
  let count = 0;
  for (const pattern of SENSITIVE_STORAGE_PATTERNS) {
    count += [...source.matchAll(new RegExp(pattern.source, "gi"))].length;
  }
  return count;
}

export function scanSrcForSensitiveBrowserStorage(srcRoot: string): string[] {
  const violations: string[] = [];
  const stack = [srcRoot];

  while (stack.length > 0) {
    const dir = stack.pop();
    if (!dir) continue;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        stack.push(full);
        continue;
      }
      if (!full.endsWith(".ts") && !full.endsWith(".tsx")) continue;
      const source = fs.readFileSync(full, "utf8");
      if (findSensitiveBrowserStorageWrites(source) > 0) {
        violations.push(path.relative(srcRoot, full));
      }
    }
  }

  return violations.sort();
}