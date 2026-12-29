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
  extractObjectKeyFromPublicUrl,
  mediaDeliveryUrl,
  objectKeyToDeliveryPath,
} from "@/lib/media/media-delivery-url";
import { getMediaStorageMode } from "@/lib/media/storage-config";

export {
  extractObjectKeyFromPublicUrl,
  mediaDeliveryUrl,
  objectKeyToDeliveryPath,
};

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

/** App-served URL for stored media (private R2 bucket; no public object URL). */
function publicUrlForKey(objectKey: string): string {
  return objectKeyToDeliveryPath(objectKey);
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