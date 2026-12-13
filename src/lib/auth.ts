import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { z } from "zod";

import { isRemovedPerson } from "@/lib/admin/user-management/constants";
import {
  checkCredentialLoginByIdentifier,
} from "@/lib/auth/credential-rate-limits";
import { authConfig } from "@/lib/auth.config";
import { prisma } from "@/lib/db";
import { verifyPassword } from "@/lib/password";

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1),
});

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      name: "Email and password",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        const parsed = loginSchema.safeParse(credentials);
        if (!parsed.success) {
          return null;
        }

        if (!checkCredentialLoginByIdentifier(parsed.data.email)) {
          return null;
        }

        const person = await prisma.person.findUnique({
          where: { email: parsed.data.email },
          include: { roles: true },
        });

        if (!person) {
          return null;
        }

        if (isRemovedPerson(person)) {
          return null;
        }

        const valid = await verifyPassword(
          parsed.data.password,
          person.passwordHash,
        );
        if (!valid) {
          return null;
        }

        if (
          process.env.ENABLE_EMAIL_VERIFICATION === "true" &&
          !person.emailVerified
        ) {
          return null;
        }

        return {
          id: person.id,
          email: person.email,
          name: person.displayName,
          roles: person.roles.map((r) => r.role),
        };
      },
    }),
  ],
});