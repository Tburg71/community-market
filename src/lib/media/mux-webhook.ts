import crypto from "node:crypto";

import { isProductionRuntime } from "@/lib/runtime-env";
import { isMuxConfigured } from "@/lib/media/storage-config";

const MUX_SIGNATURE_HEADER = "mux-signature";
const TOLERANCE_SECONDS = 5 * 60;

export type MuxSignatureResult =
  | { ok: true }
  | { ok: false; status: number; error: string };

function parseMuxSignatureHeader(header: string): {
  timestamp: number;
  signatures: string[];
} | null {
  const parts = header.split(",");
  let timestamp: number | null = null;
  const signatures: string[] = [];
  for (const part of parts) {
    const [key, value] = part.split("=");
    if (key === "t" && value) {
      timestamp = Number.parseInt(value, 10);
    } else if (key === "v1" && value) {
      signatures.push(value);
    }
  }
  if (timestamp == null || Number.isNaN(timestamp) || signatures.length === 0) {
    return null;
  }
  return { timestamp, signatures };
}

export function verifyMuxWebhookSignature(
  rawBody: string,
  signatureHeader: string | null,
): MuxSignatureResult {
  const secret = process.env.MUX_WEBHOOK_SIGNING_SECRET?.trim();
  const muxLive = isMuxConfigured();

  if (isProductionRuntime() && muxLive && !secret) {
    return {
      ok: false,
      status: 500,
      error: "Mux webhook signing secret not configured",
    };
  }

  if (!secret) {
    if (isProductionRuntime() && muxLive) {
      return {
        ok: false,
        status: 401,
        error: "Invalid signature",
      };
    }
    return { ok: true };
  }

  if (!signatureHeader) {
    return { ok: false, status: 401, error: "Missing Mux-Signature" };
  }

  const parsed = parseMuxSignatureHeader(signatureHeader);
  if (!parsed) {
    return { ok: false, status: 401, error: "Invalid Mux-Signature" };
  }

  const now = Math.floor(Date.now() / 1000);
  if (Math.abs(now - parsed.timestamp) > TOLERANCE_SECONDS) {
    return { ok: false, status: 401, error: "Stale Mux-Signature" };
  }

  const signedPayload = `${parsed.timestamp}.${rawBody}`;
  const expected = crypto
    .createHmac("sha256", secret)
    .update(signedPayload)
    .digest("hex");

  const valid = parsed.signatures.some((sig) =>
    timingSafeEqualHex(sig, expected),
  );
  if (!valid) {
    return { ok: false, status: 401, error: "Invalid signature" };
  }
  return { ok: true };
}

function timingSafeEqualHex(a: string, b: string): boolean {
  try {
    const ab = Buffer.from(a, "hex");
    const bb = Buffer.from(b, "hex");
    if (ab.length !== bb.length) return false;
    return crypto.timingSafeEqual(ab, bb);
  } catch {
    return false;
  }
}

export function muxSignatureHeaderName(): string {
  return MUX_SIGNATURE_HEADER;
}