import fs from "node:fs/promises";

import { NextResponse } from "next/server";

import { auth } from "@/lib/auth";
import {
  MediaObjectKeyError,
  readObject,
} from "@/lib/media/object-storage";
import { canReadMediaObjectKey } from "@/lib/media/media-file-access";
import { resolveMediaLocalPath } from "@/lib/media/local-path-jail";
import { getMediaStorageMode } from "@/lib/media/storage-config";

type RouteContext = { params: Promise<{ key: string[] }> };

const CONTENT_TYPES: Record<string, string> = {
  webp: "image/webp",
  avif: "image/avif",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
};

export async function GET(_request: Request, context: RouteContext) {
  const { key } = await context.params;
  const objectKey = key.map((part) => decodeURIComponent(part)).join("/");

  const session = await auth();
  const allowed = canReadMediaObjectKey(objectKey, {
    userId: session?.user?.id ?? null,
    roles: session?.user?.roles,
  });
  if (!allowed) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const ext = objectKey.split(".").pop()?.toLowerCase() ?? "";
  const contentType = CONTENT_TYPES[ext] ?? "application/octet-stream";

  try {
    const data =
      getMediaStorageMode() === "local"
        ? await fs.readFile(resolveMediaLocalPath(objectKey))
        : await readObject(objectKey);
    return new NextResponse(new Uint8Array(data), {
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch (error) {
    if (error instanceof MediaObjectKeyError) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
}