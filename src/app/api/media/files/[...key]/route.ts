import fs from "node:fs/promises";
import path from "node:path";

import { NextResponse } from "next/server";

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
  if (getMediaStorageMode() !== "local") {
    return NextResponse.json({ error: "Not available" }, { status: 404 });
  }

  const { key } = await context.params;
  const objectKey = key.map((part) => decodeURIComponent(part)).join("/");
  const filePath = path.join(getLocalMediaRoot(), objectKey);
  try {
    const data = await fs.readFile(filePath);
    const ext = objectKey.split(".").pop()?.toLowerCase() ?? "";
    const contentType = CONTENT_TYPES[ext] ?? "application/octet-stream";
    return new NextResponse(data, {
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
}