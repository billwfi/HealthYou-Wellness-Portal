"use client";

import { useState, type FormEvent } from "react";
import { authClient } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { Field, FormError, successNoticeClass } from "@/components/auth/field";

export function ForgotPasswordForm() {
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const email = String(new FormData(e.currentTarget).get("email")).trim();
    if (!/^[^\s@]+@[^\s@]+$/.test(email)) {
      setError("Enter a valid email address.");
      document.getElementById("email")?.focus();
      return;
    }
    setPending(true);
    setError(null);
    const { error } = await authClient.requestPasswordReset({ email, redirectTo: "/reset-password" });
    setPending(false);
    if (error) {
      setError(error.message ?? "We couldn't send the link. Please try again.");
      return;
    }
    setSentTo(email);
  }

  if (sentTo) {
    // Same message whether or not the account exists, so this page can't reveal who has one.
    return (
      <Notice className={successNoticeClass}>
        If {sentTo} has a Reach Your Peak account, we&apos;ve sent it a link to reset the password. The link works for
        one hour. Check your junk folder if it isn&apos;t there in a few minutes.
      </Notice>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <FormError message={error} />
      <Field label="Email" id="email" type="email" autoComplete="email" required aria-invalid={error ? true : undefined} />
      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending ? "Sending…" : "Send reset link"}
      </Button>
    </form>
  );
}
