"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { authClient } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { Field, FormError, successNoticeClass } from "@/components/auth/field";

export function ResetPasswordForm({ token }: { token: string }) {
  const [error, setError] = useState<string | null>(null);
  const [invalid, setInvalid] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const password = String(form.get("password"));
    const confirm = String(form.get("confirm"));
    const problem: [string, string] | null =
      password.length < 10
        ? ["password", "Your password needs at least 10 characters."]
        : password !== confirm
          ? ["confirm", "The two passwords don't match."]
          : null;
    if (problem) {
      setInvalid(problem[0]);
      setError(problem[1]);
      document.getElementById(problem[0])?.focus();
      return;
    }
    setInvalid(null);
    setPending(true);
    setError(null);
    const { error } = await authClient.resetPassword({ newPassword: password, token });
    setPending(false);
    if (error) {
      setError(
        error.code === "INVALID_TOKEN"
          ? "That reset link has expired or was already used. Ask for a new one below."
          : (error.message ?? "We couldn't change your password. Please try again."),
      );
      return;
    }
    setDone(true);
  }

  if (done) {
    return (
      <div className="space-y-4">
        <Notice className={successNoticeClass}>Your password is changed. You&apos;ve been signed out everywhere else.</Notice>
        <Link href="/sign-in" className="inline-block font-semibold text-primary hover:underline">
          Sign in with your new password
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <FormError message={error} />
      <Field
        label="New password"
        id="password"
        type="password"
        autoComplete="new-password"
        minLength={10}
        hint="At least 10 characters."
        required
        aria-invalid={invalid === "password" || undefined}
      />
      <Field
        label="Confirm new password"
        id="confirm"
        type="password"
        autoComplete="new-password"
        required
        aria-invalid={invalid === "confirm" || undefined}
      />
      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending ? "Saving…" : "Save new password"}
      </Button>
      {error && (
        <Link href="/forgot-password" className="inline-block text-sm font-semibold text-primary hover:underline">
          Send me a new link
        </Link>
      )}
    </form>
  );
}
