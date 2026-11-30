export type MediaStorageMode = "local" | "r2";

export function getMediaStorageMode(): MediaStorageMode {
  if (
    process.env.R2_BUCKET_NAME &&
    process.env.R2_ACCESS_KEY_ID &&
    process.env.R2_SECRET_ACCESS_KEY &&
    process.env.R2_ACCOUNT_ID
  ) {
    return "r2";
  }
  return "local";
}

export function getR2PublicBaseUrl(): string {
  const fromEnv = process.env.R2_PUBLIC_BASE_URL?.replace(/\/$/, "");
  if (fromEnv) return fromEnv;
  const bucket = process.env.R2_BUCKET_NAME ?? "media";
  const account = process.env.R2_ACCOUNT_ID ?? "local";
  return `https://${bucket}.${account}.r2.cloudflarestorage.com`;
}

export function isMuxConfigured(): boolean {
  return Boolean(process.env.MUX_TOKEN_ID && process.env.MUX_TOKEN_SECRET);
}

export function getLocalMediaRoot(): string {
  return process.env.LOCAL_MEDIA_DIR ?? `${process.cwd()}/.data/media`;
}