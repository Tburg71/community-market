import fs from "node:fs/promises";
import path from "node:path";

import { NextResponse } from "next/server";

import { readObject } from "@/lib/media/object-storage";
import { getLocalMediaRoot, getMediaStorageMode } from "@/lib/media/storage-config";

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
  const ext = objectKey.split(".").pop()?.toLowerCase() ?? "";
  const contentType = CONTENT_TYPES[ext] ?? "application/octet-stream";

  try {
    const data =
      getMediaStorageMode() === "local"
        ? await fs.readFile(path.join(getLocalMediaRoot(), objectKey))
        : await readObject(objectKey);
    return new NextResponse(new Uint8Array(data), {
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
}