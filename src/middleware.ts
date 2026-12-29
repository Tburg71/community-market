import { NextResponse } from "next/server";

import {
  checkCredentialLoginByIp,
  credentialRateLimitExceededMessage,
} from "@/lib/auth/credential-rate-limits";
import { getClientIpFromHeaders } from "@/lib/auth/request-client-ip";
import { edgeAuth } from "@/lib/auth.edge";
import { adminConsoleGuard } from "@/lib/admin/admin-console-access";
import { hasAdminAccess } from "@/lib/roles";
import {
  buildSecurityResponseHeaders,
  createCspNonce,
  shouldEnforceHttps,
  withCspRequestHeaders,
} from "@/lib/security/middleware-security";

function applySecurity(
  request: Parameters<Parameters<typeof edgeAuth>[0]>[0],
  response: NextResponse,
  nonce: string,
): NextResponse {
  for (const [key, value] of buildSecurityResponseHeaders({
    request,
    nonce,
  })) {
    response.headers.set(key, value);
  }
  return response;
}

export default edgeAuth((req) => {
  const nonce = createCspNonce();

  if (shouldEnforceHttps(req)) {
    const httpsUrl = req.nextUrl.clone();
    httpsUrl.protocol = "https:";
    return applySecurity(req, NextResponse.redirect(httpsUrl, 308), nonce);
  }

  const requestHeaders = withCspRequestHeaders(req, nonce);

  let response: NextResponse | undefined;
  const { pathname } = req.nextUrl;

  if (
    req.method === "POST" &&
    pathname === "/api/auth/callback/credentials" &&
    !checkCredentialLoginByIp(getClientIpFromHeaders(req.headers))
  ) {
    response = NextResponse.json(
      { error: credentialRateLimitExceededMessage() },
      { status: 429, headers: requestHeaders },
    );
  } else if (pathname.startsWith("/api/admin")) {
    if (!hasAdminAccess(req.auth?.user?.roles)) {
      response = NextResponse.json(
        { error: "Forbidden" },
        { status: 403, headers: requestHeaders },
      );
    }
  } else if (pathname.startsWith("/admin/signin")) {
    if (hasAdminAccess(req.auth?.user?.roles)) {
      response = NextResponse.redirect(new URL("/admin", req.nextUrl), {
        headers: requestHeaders,
      });
    }
  } else if (pathname.startsWith("/admin")) {
    const adminAccess = adminConsoleGuard(
      Boolean(req.auth),
      req.auth?.user?.roles,
    );
    if (adminAccess === "redirect_signin") {
      const signInUrl = new URL("/admin/signin", req.nextUrl);
      const returnPath = `${pathname}${req.nextUrl.search}`;
      signInUrl.searchParams.set("callbackUrl", returnPath);
      response = NextResponse.redirect(signInUrl, {
        headers: requestHeaders,
      });
    } else if (adminAccess === "forbidden") {
      response = new NextResponse("Forbidden", {
        status: 403,
        headers: requestHeaders,
      });
    }
  }

  if (!response) {
    response = NextResponse.next({
      request: { headers: requestHeaders },
    });
  }

  return applySecurity(req, response, nonce);
});

export const config = {
  matcher: [
    {
      source:
        "/((?!_next/static|_next/image|favicon.ico|icons|manifest.json|sw.js).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};