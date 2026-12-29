import path from "node:path";

import { getLocalMediaRoot } from "@/lib/media/storage-config";

export class MediaObjectKeyError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MediaObjectKeyError";
  }
}

/** Reject empty, absolute, or traversal object keys before local or remote storage I/O. */
export function assertSafeMediaObjectKey(objectKey: string): void {
  if (!objectKey || typeof objectKey !== "string") {
    throw new MediaObjectKeyError("Invalid object key");
  }
  if (objectKey.startsWith("/") || objectKey.includes("\\")) {
    throw new MediaObjectKeyError("Invalid object key");
  }
  const segments = objectKey.split("/");
  if (segments.some((seg) => seg === ".." || seg === ".")) {
    throw new MediaObjectKeyError("Invalid object key");
  }
}

export function resolveMediaLocalPath(objectKey: string): string {
  assertSafeMediaObjectKey(objectKey);
  const root = path.resolve(getLocalMediaRoot());
  const resolved = path.resolve(root, objectKey);
  const rootWithSep = root.endsWith(path.sep) ? root : `${root}${path.sep}`;
  if (!resolved.startsWith(rootWithSep) && resolved !== root) {
    throw new MediaObjectKeyError("Path escapes media root");
  }
  return resolved;
}