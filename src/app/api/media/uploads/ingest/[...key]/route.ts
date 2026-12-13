import { NextResponse } from "next/server";

import { requireProducerAccess } from "@/lib/api/producer-auth";
import { MediaObjectKeyError, putObject } from "@/lib/media/object-storage";
import { getMediaStorageMode } from "@/lib/media/storage-config";

type RouteContext = { params: Promise<{ key: string[] }> };

export async function PUT(request: Request, context: RouteContext) {
  if (getMediaStorageMode() !== "local") {
    return NextResponse.json({ error: "Not available" }, { status: 404 });
  }

  const authResult = await requireProducerAccess();
  if (!authResult.ok) return authResult.response;

  const { key } = await context.params;
  const objectKey = key.map((part) => decodeURIComponent(part)).join("/");
  if (!objectKey.startsWith(`uploads/${authResult.userId}/`)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = Buffer.from(await request.arrayBuffer());
  const contentType = request.headers.get("content-type") ?? "image/webp";
  try {
    await putObject(objectKey, body, contentType);
  } catch (error) {
    if (error instanceof MediaObjectKeyError) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    throw error;
  }
  return NextResponse.json({ ok: true });
}