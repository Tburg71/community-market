import type { RoleKind } from "@prisma/client";
import "next-auth";
import "next-auth/jwt";

declare module "next-auth" {
  interface User {
    id: string;
    roles: RoleKind[];
  }

  interface Session {
    loginAt?: string;
    user: {
      id: string;
      email?: string | null;
      name?: string | null;
      roles: RoleKind[];
    };
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    roles?: RoleKind[];
    loginAt?: string;
  }
}