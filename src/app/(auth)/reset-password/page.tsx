import type { Metadata } from "next";
import Link from "next/link";
import { FormError } from "@/components/auth/field";
import { ResetPasswordForm } from "./reset-password-form";

export const metadata: Metadata = { title: "Choose a new password" };

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string; error?: string }> }) {
  const { token, error } = await searchParams;
  return (
    <>
      <h1 className="text-2xl font-extrabold tracking-tight text-ink">Choose a new password</h1>
      {token && !error ? (
        <>
          <p className="mt-1 mb-8 text-ink-muted">You&apos;ll use it the next time you sign in.</p>
          <ResetPasswordForm token={token} />
        </>
      ) : (
        <div className="mt-6 space-y-4">
          <FormError message="That reset link has expired or was already used. Reset links work once, for one hour." />
          <Link href="/forgot-password" className="inline-block font-semibold text-primary hover:underline">
            Send me a new link
          </Link>
        </div>
      )}
    </>
  );
}
