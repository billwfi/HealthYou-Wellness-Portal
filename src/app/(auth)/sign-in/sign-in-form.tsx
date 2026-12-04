"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { authClient } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { Field, FormError, VERIFY_CALLBACK, successNoticeClass } from "@/components/auth/field";

export function SignInForm({ next }: { next: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const email = String(form.get("email")).trim();
    setPending(true);
    setError(null);
    setSentTo(null);
    const { error } = await authClient.signIn.email({
      email,
      password: String(form.get("password")),
      rememberMe: true,
      callbackURL: VERIFY_CALLBACK, // used by the confirmation link sent to unverified members
    });
    if (error?.code === "EMAIL_NOT_VERIFIED") {
      setSentTo(email);
      setPending(false);
      return;
    }
    if (error) {
      setError(error.message ?? "We couldn't sign you in. Check your email and password.");
      setPending(false);
      document.getElementById("email")?.focus();
      return;
    }
    router.replace(next);
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      {sentTo && (
        <Notice key={sentTo} className={successNoticeClass}>
          Please confirm your email first. We sent a link to {sentTo}; open it, then you&apos;re in. Check your junk
          folder if it isn&apos;t there in a few minutes.
        </Notice>
      )}
      <FormError message={error} />
      <Field label="Email" id="email" type="email" autoComplete="email" required aria-invalid={error ? true : undefined} />
      <div>
        <Field label="Password" id="password" type="password" autoComplete="current-password" required aria-invalid={error ? true : undefined} />
        <Link href="/forgot-password" className="mt-1.5 inline-block text-sm font-semibold text-primary hover:underline">
          Forgot password?
        </Link>
      </div>
      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending ? "Signing in…" : "Sign in"}
      </Button>
    </form>
  );
}
