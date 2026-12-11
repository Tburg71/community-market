import { NextResponse } from "next/server";

import { edgeAuth } from "@/lib/auth.edge";
import { hasAdminAccess } from "@/lib/roles";

export default edgeAuth((req) => {
  const { pathname } = req.nextUrl;
  if (pathname.startsWith("/admin/signin")) {
    if (hasAdminAccess(req.auth?.user?.roles)) {
      return NextResponse.redirect(new URL("/admin", req.nextUrl));
    }
    return;
  }
  if (pathname.startsWith("/admin")) {
    if (!hasAdminAccess(req.auth?.user?.roles)) {
      return new NextResponse("Forbidden", { status: 403 });
    }
  }
});

export const config = {
  matcher: ["/admin/:path*"],
};