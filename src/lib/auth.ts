import "server-only";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { db } from "@/db";

// Needs all three: the tenant ID limits sign-in to one organization (never "common", which admits any Microsoft account).
const microsoftConfigured = Boolean(
  process.env.MICROSOFT_CLIENT_ID && process.env.MICROSOFT_CLIENT_SECRET && process.env.MICROSOFT_TENANT_ID,
);

/** Staff domain: verified accounts here get the admin role automatically. */
const ADMIN_EMAIL_DOMAIN = "@myhealthyou.com";

/**
 * Only verified emails count: email/password sign-up does not verify addresses,
 * so anyone could otherwise register an @myhealthyou.com address and become admin.
 * Microsoft SSO sets emailVerified from the identity provider's claims.
 */
function isStaffAdmin(user: { email?: string | null; emailVerified?: boolean | null }) {
  return Boolean(user.emailVerified && user.email?.trim().toLowerCase().endsWith(ADMIN_EMAIL_DOMAIN));
}

export const auth = betterAuth({
  appName: "Reach Your Peak",
  database: prismaAdapter(db, { provider: "sqlserver", transaction: true }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 10,
  },
  // Staff SSO: set the MICROSOFT_* env vars to enable "Sign in with Microsoft".
  socialProviders: microsoftConfigured
    ? {
        microsoft: {
          clientId: process.env.MICROSOFT_CLIENT_ID!,
          clientSecret: process.env.MICROSOFT_CLIENT_SECRET!,
          tenantId: process.env.MICROSOFT_TENANT_ID!,
        },
      }
    : undefined,
  user: {
    additionalFields: {
      firstName: { type: "string", required: false },
      lastName: { type: "string", required: false },
      role: { type: "string", required: false, defaultValue: "member", input: false },
    },
  },
  session: {
    cookieCache: { enabled: true, maxAge: 5 * 60 },
  },
  databaseHooks: {
    user: {
      create: {
        // New staff accounts start as admin.
        before: async (user) => (isStaffAdmin(user) ? { data: { ...user, role: "admin" } } : undefined),
      },
    },
    session: {
      create: {
        // Existing staff accounts (or ones verified later) are promoted on their next sign-in.
        // Never demotes: admins granted by make-admin keep their role.
        before: async (session) => {
          const user = await db.user.findUnique({
            where: { id: session.userId },
            select: { email: true, emailVerified: true, role: true },
          });
          if (user && user.role !== "admin" && isStaffAdmin(user)) {
            await db.user.update({ where: { id: session.userId }, data: { role: "admin" } });
          }
        },
      },
    },
  },
  plugins: [nextCookies()], // must stay last
});

export type Session = typeof auth.$Infer.Session;
export const isMicrosoftSsoEnabled = microsoftConfigured;
