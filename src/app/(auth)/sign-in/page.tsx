import type { Metadata } from "next";
import Link from "next/link";
import { isMicrosoftSsoEnabled } from "@/lib/auth";
import { MicrosoftButton } from "@/components/auth/microsoft-button";
import { FormError, safeNext } from "@/components/auth/field";
import { SignInForm } from "./sign-in-form";

export const metadata: Metadata = { title: "Sign in" };

/** Errors from an emailed confirmation link (better-auth appends ?error=CODE). */
const linkErrors: Record<string, string> = {
  TOKEN_EXPIRED: "That confirmation link has expired. Sign in and we'll email you a new one.",
  INVALID_TOKEN: "That confirmation link isn't valid anymore. Sign in and we'll email you a new one.",
};
const fallbackLinkError = "We couldn't confirm your email with that link. Sign in and we'll email you a new one.";

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const params = await searchParams;
  const next = safeNext(params.next);
  const linkError = params.error ? (linkErrors[params.error] ?? fallbackLinkError) : null;
  return (
    <>
      <h1 className="text-2xl font-extrabold tracking-tight text-ink">Welcome back</h1>
      <p className="mt-1 mb-8 text-ink-muted">Sign in to keep reaching your peak.</p>
      {linkError && (
        <div className="mb-4">
          <FormError message={linkError} />
        </div>
      )}
      {isMicrosoftSsoEnabled && <MicrosoftButton next={next} />}
      <SignInForm next={next} />
      <p className="mt-6 text-center text-sm text-ink-muted">
        New to Reach Your Peak?{" "}
        <Link href="/sign-up" className="font-semibold text-primary hover:underline">
          Create an account
        </Link>
      </p>
    </>
  );
}
