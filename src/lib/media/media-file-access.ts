import { hasAdminAccess } from "@/lib/roles";

import { assertSafeMediaObjectKey, MediaObjectKeyError } from "@/lib/media/local-path-jail";

export type MediaFileAccessClass = "public" | "owner" | "deny";

export function classifyMediaObjectKey(objectKey: string): MediaFileAccessClass {
  try {
    assertSafeMediaObjectKey(objectKey);
  } catch (error) {
    if (error instanceof MediaObjectKeyError) {
      return "deny";
    }
    throw error;
  }
  if (objectKey.startsWith("products/")) {
    return "public";
  }
  if (
    objectKey.startsWith("payment-qr/") ||
    objectKey.startsWith("problem-reports/") ||
    objectKey.startsWith("uploads/")
  ) {
    return "owner";
  }
  return "deny";
}

function ownerIdFromObjectKey(objectKey: string): string | null {
  const parts = objectKey.split("/");
  if (parts.length < 2) return null;
  const prefix = parts[0];
  if (
    prefix === "payment-qr" ||
    prefix === "problem-reports" ||
    prefix === "uploads"
  ) {
    return parts[1] ?? null;
  }
  return null;
}

export function canReadMediaObjectKey(
  objectKey: string,
  viewer: { userId: string | null; roles: string[] | undefined },
): boolean {
  const access = classifyMediaObjectKey(objectKey);
  if (access === "deny") return false;
  if (access === "public") return true;
  if (hasAdminAccess(viewer.roles)) return true;
  const ownerId = ownerIdFromObjectKey(objectKey);
  return ownerId !== null && ownerId === viewer.userId;
}