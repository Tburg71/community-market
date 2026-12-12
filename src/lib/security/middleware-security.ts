import type { NextRequest } from "next/server";

import {
  buildApiContentSecurityPolicy,
  buildDocumentContentSecurityPolicy,
} from "@/lib/security/csp";

const HSTS_VALUE = "max-age=31536000; includeSubDomains; preload";

export function isLoopbackHostname(hostname: string): boolean {
  return (
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    hostname === "[::1]"
  );
}

export function shouldEnforceHttps(request: NextRequest): boolean {
  if (process.env.NODE_ENV !== "production") {
    return false;
  }
  if (isLoopbackHostname(request.nextUrl.hostname)) {
    // next start sets x-forwarded-proto=http on plain HTTP; skip redirect on loopback (Lighthouse CI).
    return false;
  }
  const proto = request.headers.get("x-forwarded-proto");
  return proto === "http";
}

export function isApiPath(pathname: string): boolean {
  return pathname.startsWith("/api/");
}

export function createCspNonce(): string {
  return Buffer.from(crypto.randomUUID()).toString("base64");
}

export function buildSecurityResponseHeaders(input: {
  request: NextRequest;
  nonce: string;
}): Headers {
  const { request, nonce } = input;
  const headers = new Headers();
  const pathname = request.nextUrl.pathname;
  const isDev = process.env.NODE_ENV === "development";

  const csp = isApiPath(pathname)
    ? buildApiContentSecurityPolicy()
    : buildDocumentContentSecurityPolicy({ nonce, isDev });
  headers.set("Content-Security-Policy", csp);

  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  headers.set(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=(), payment=()",
  );
  headers.set("X-Frame-Options", "DENY");

  if (process.env.NODE_ENV === "production") {
    headers.set("Strict-Transport-Security", HSTS_VALUE);
  }

  return headers;
}

/** Clone request headers with CSP nonce for Next.js script tagging. */
export function withCspRequestHeaders(
  request: NextRequest,
  nonce: string,
): Headers {
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  if (!isApiPath(request.nextUrl.pathname)) {
    const isDev = process.env.NODE_ENV === "development";
    requestHeaders.set(
      "Content-Security-Policy",
      buildDocumentContentSecurityPolicy({ nonce, isDev }),
    );
  }
  return requestHeaders;
}