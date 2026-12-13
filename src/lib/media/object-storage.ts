import fs from "node:fs/promises";
import path from "node:path";

import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

import {
  assertSafeMediaObjectKey,
  MediaObjectKeyError,
  resolveMediaLocalPath,
} from "@/lib/media/local-path-jail";
import {
  getMediaStorageMode,
  getR2PublicBaseUrl,
} from "@/lib/media/storage-config";

export { MediaObjectKeyError };

let s3Client: S3Client | null = null;

function getS3Client(): S3Client {
  if (!s3Client) {
    s3Client = new S3Client({
      region: "auto",
      endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: process.env.R2_ACCESS_KEY_ID ?? "",
        secretAccessKey: process.env.R2_SECRET_ACCESS_KEY ?? "",
      },
    });
  }
  return s3Client;
}

export function objectKeyToDeliveryPath(objectKey: string): string {
  const encoded = objectKey
    .split("/")
    .map((part) => encodeURIComponent(part))
    .join("/");
  return `/api/media/files/${encoded}`;
}

/** App-served URL for stored media (private R2 bucket; no public object URL). */
function publicUrlForKey(objectKey: string): string {
  return objectKeyToDeliveryPath(objectKey);
}

/** Rewrites legacy public R2 URLs to the app media proxy (T10.3). */
export function mediaDeliveryUrl(
  storedUrl: string | null | undefined,
): string | null {
  if (!storedUrl) return null;
  if (storedUrl.startsWith("/api/media/files/")) {
    return storedUrl;
  }
  const key = extractObjectKeyFromPublicUrl(storedUrl);
  if (!key) return storedUrl;
  return objectKeyToDeliveryPath(key);
}

async function putLocal(objectKey: string, body: Buffer) {
  const target = resolveMediaLocalPath(objectKey);
  await fs.mkdir(path.dirname(target), { recursive: true });
  await fs.writeFile(target, body);
  return publicUrlForKey(objectKey);
}

export async function putObject(
  objectKey: string,
  body: Buffer,
  contentType: string,
): Promise<string> {
  assertSafeMediaObjectKey(objectKey);
  const mode = getMediaStorageMode();
  if (mode === "local") {
    return putLocal(objectKey, body);
  }
  const bucket = process.env.R2_BUCKET_NAME ?? "media";
  await getS3Client().send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: objectKey,
      Body: body,
      ContentType: contentType,
    }),
  );
  return publicUrlForKey(objectKey);
}

export async function createPresignedPutUrl(
  objectKey: string,
  contentType: string,
  expiresInSeconds = 900,
): Promise<{ uploadUrl: string; publicUrl: string }> {
  assertSafeMediaObjectKey(objectKey);
  const publicUrl = publicUrlForKey(objectKey);
  const mode = getMediaStorageMode();
  if (mode === "local") {
    return {
      uploadUrl: `/api/media/uploads/ingest/${encodeURIComponent(objectKey)}`,
      publicUrl,
    };
  }
  const bucket = process.env.R2_BUCKET_NAME ?? "media";
  const command = new PutObjectCommand({
    Bucket: bucket,
    Key: objectKey,
    ContentType: contentType,
  });
  const uploadUrl = await getSignedUrl(getS3Client(), command, {
    expiresIn: expiresInSeconds,
  });
  return { uploadUrl, publicUrl };
}

export async function createPresignedGetUrl(
  objectKey: string,
  expiresInSeconds = 900,
): Promise<string> {
  assertSafeMediaObjectKey(objectKey);
  const mode = getMediaStorageMode();
  if (mode === "local") {
    return objectKeyToDeliveryPath(objectKey);
  }
  const bucket = process.env.R2_BUCKET_NAME ?? "media";
  const command = new GetObjectCommand({
    Bucket: bucket,
    Key: objectKey,
  });
  return getSignedUrl(getS3Client(), command, {
    expiresIn: expiresInSeconds,
  });
}

export async function deleteObject(objectKey: string): Promise<void> {
  assertSafeMediaObjectKey(objectKey);
  const mode = getMediaStorageMode();
  if (mode === "local") {
    const target = resolveMediaLocalPath(objectKey);
    await fs.rm(target, { force: true });
    return;
  }
  const bucket = process.env.R2_BUCKET_NAME ?? "media";
  await getS3Client().send(
    new DeleteObjectCommand({ Bucket: bucket, Key: objectKey }),
  );
}

export function extractObjectKeyFromPublicUrl(url: string): string | null {
  if (url.startsWith("/api/media/files/")) {
    return decodeURIComponent(url.replace(/^\/api\/media\/files\//, ""));
  }
  if (url.includes(".r2.cloudflarestorage.com/")) {
    try {
      const parsed = new URL(url);
      const key = parsed.pathname.replace(/^\//, "");
      return key.length > 0 ? key : null;
    } catch {
      return null;
    }
  }
  const base = getR2PublicBaseUrl();
  if (url.startsWith(`${base}/`)) {
    return url.slice(base.length + 1);
  }
  return null;
}

export async function readLocalObject(objectKey: string): Promise<Buffer> {
  const target = resolveMediaLocalPath(objectKey);
  return fs.readFile(target);
}

export async function readObject(objectKey: string): Promise<Buffer> {
  assertSafeMediaObjectKey(objectKey);
  const mode = getMediaStorageMode();
  if (mode === "local") {
    return readLocalObject(objectKey);
  }
  const bucket = process.env.R2_BUCKET_NAME ?? "media";
  const response = await getS3Client().send(
    new GetObjectCommand({ Bucket: bucket, Key: objectKey }),
  );
  const bytes = await response.Body?.transformToByteArray();
  if (!bytes) {
    throw new Error("Empty object body");
  }
  return Buffer.from(bytes);
}