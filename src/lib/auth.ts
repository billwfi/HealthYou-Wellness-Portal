import "server-only";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { db } from "@/db";
import { actionEmail, isEmailConfigured, sendEmail } from "./email";

// Needs all three: the tenant ID limits sign-in to one organization (never "common", which admits any Microsoft account).
const microsoftConfigured = Boolean(
  process.env.MICROSOFT_CLIENT_ID && process.env.MICROSOFT_CLIENT_SECRET && process.env.MICROSOFT_TENANT_ID,
);

/** Staff domain: verified accounts here get the admin role automatically. */
const ADMIN_EMAIL_DOMAIN = "@myhealthyou.com";

/**
 * Only verified emails count, so nobody can register an @myhealthyou.com address
 * they don't own and become admin. Password accounts verify through an emailed
 * link (or a password reset); Microsoft SSO sets emailVerified from Entra's claims.
 */
function isStaffAdmin(user: { email?: string | null; emailVerified?: boolean | null }) {
  return Boolean(user.emailVerified && user.email?.trim().toLowerCase().endsWith(ADMIN_EMAIL_DOMAIN));
}

/**
 * Password accounts must verify their email before they can sign in. Production
 * without email settings would lock every password member out, so there the
 * requirement is off (and the app logs that email isn't configured).
 */
const requireEmailVerification = isEmailConfigured || process.env.NODE_ENV !== "production";

/** Send without awaiting, so response times don't reveal whether an account exists. */
function sendInBackground(email: Parameters<typeof sendEmail>[0]) {
  sendEmail(email).catch((e) => console.error(`[email] Failed to send "${email.subject}":`, e));
}

export const auth = betterAuth({
  appName: "Reach Your Peak",
  database: prismaAdapter(db, { provider: "sqlserver", transaction: true }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 10,
    requireEmailVerification,
    resetPasswordTokenExpiresIn: 60 * 60, // 1 hour
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, url }) => {
      sendInBackground({
        to: user.email,
        subject: "Reset your Reach Your Peak password",
        ...actionEmail({
          name: (user as { firstName?: string | null }).firstName ?? user.name,
          intro: "We got a request to reset your password. The link works for one hour.",
          action: "Choose a new password",
          url,
          outro: "If you didn't ask for this, you can ignore this email; your password won't change.",
        }),
      });
    },
    // The reset link reached their inbox, which proves they own the address.
    onPasswordReset: async ({ user }) => {
      if (!user.emailVerified) await db.user.update({ where: { id: user.id }, data: { emailVerified: true } });
    },
  },
  emailVerification: {
    sendOnSignUp: true,
    sendOnSignIn: true, // existing unverified members get a fresh link when they try to sign in
    autoSignInAfterVerification: true,
    expiresIn: 24 * 60 * 60, // 24 hours
    sendVerificationEmail: async ({ user, url }) => {
      sendInBackground({
        to: user.email,
        subject: "Confirm your email for Reach Your Peak",
        ...actionEmail({
          name: (user as { firstName?: string | null }).firstName ?? user.name,
          intro: "Please confirm this is your email address so you can sign in. The link works for 24 hours.",
          action: "Confirm my email",
          url,
          outro: "If you didn't create a Reach Your Peak account, you can ignore this email.",
        }),
      });
    },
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
