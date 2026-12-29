import type { RoleKind } from "@prisma/client";
import type { NextAuthConfig } from "next-auth";

const useSecureCookies = process.env.NODE_ENV === "production";

const sessionCookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  path: "/",
  secure: useSecureCookies,
};

export const authConfig = {
  pages: {
    signIn: "/signin",
  },
  session: {
    strategy: "jwt",
  },
  cookies: {
    sessionToken: { options: sessionCookieOptions },
    callbackUrl: { options: sessionCookieOptions },
    csrfToken: { options: sessionCookieOptions },
    pkceCodeVerifier: { options: sessionCookieOptions },
    state: { options: sessionCookieOptions },
    nonce: { options: sessionCookieOptions },
    webauthnChallenge: { options: sessionCookieOptions },
  },
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.sub = user.id;
        token.roles = user.roles;
        token.email = user.email;
        token.name = user.name;
        token.loginAt = new Date().toISOString();
      }
      return token;
    },
    session({ session, token }) {
      if (session.user) {
        session.user.id = token.sub ?? "";
        session.user.roles = (token.roles as RoleKind[] | undefined) ?? [];
      }
      session.loginAt =
        typeof token.loginAt === "string" ? token.loginAt : undefined;
      return session;
    },
  },
  providers: [],
} satisfies NextAuthConfig;