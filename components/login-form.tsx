"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";

type Errors = Record<string, string>;

type ApiResponse = {
  ok?: boolean;
  user?: { registrationCompleted?: boolean };
  error?: { code?: string; message?: string; fields?: Record<string, string> };
};

const inputClass =
  "mt-1 block w-full rounded-md border border-[var(--rule)] bg-white px-3 py-2.5 text-base " +
  "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--teal)] " +
  "aria-[invalid=true]:border-[var(--danger)]";

const buttonClass =
  "w-full rounded-md bg-[var(--ink)] px-5 py-3 text-base font-medium text-white hover:bg-[#1b4552] " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--teal)] " +
  "disabled:cursor-not-allowed disabled:opacity-50";

// only go back to a page on this site (blocks "//evil.com" and "https://...")
function safeNext(raw: string | null): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//") || raw.startsWith("/\\")) return "/dashboard";
  if (raw.startsWith("/login") || raw.startsWith("/register")) return "/dashboard";
  return raw;
}

// defaultEmail: the email they just signed up with, if any
export function LoginForm({ defaultEmail = "" }: { defaultEmail?: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = safeNext(searchParams.get("next"));
  const banner =
    searchParams.get("created") === "1"
      ? { bold: "Account created successfully!", rest: "Please log in." }
      : searchParams.get("reset") === "1"
        ? { bold: "Password changed successfully!", rest: "Please log in to your account." }
        : null;

  const [email, setEmail] = useState(defaultEmail);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setErrors({});
    setFormError("");
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      let json: ApiResponse | null = null;
      try {
        json = await res.json();
      } catch {}

      if (res.ok && json?.ok) {
        // signed in but never finished the register form: send them back to it
        router.push(json.user?.registrationCompleted === false ? "/register" : next);
        router.refresh();
        return;
      }
      if (json?.error?.fields) setErrors(json.error.fields);
      setFormError(
        json?.error?.message ?? `Could not log in (server answered ${res.status}). Please try again.`
      );
    } catch {
      setFormError("Could not reach the server. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="mt-6 space-y-5" noValidate>
        {banner && !formError ? (
        <div role="status" className="flex items-start gap-3 rounded-lg border border-[var(--teal)] bg-white p-4">
          <svg aria-hidden="true" viewBox="0 0 20 20" className="mt-0.5 h-5 w-5 shrink-0 text-[var(--teal)]" fill="none" stroke="currentColor" strokeWidth="2.2">
            <path d="M4 10.5l4 4 8-9" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <p>
            <strong>{banner.bold}</strong> {banner.rest}
          </p>
        </div>
      ) : null}
      <div>
        <label htmlFor="email" className="text-sm font-medium">
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          aria-invalid={errors.email ? true : undefined}
          aria-describedby={errors.email ? "email-error" : undefined}
          className={inputClass}
        />
        {errors.email ? (
          <p id="email-error" className="mt-1 text-sm font-medium text-[var(--danger)]">
            {errors.email}
          </p>
        ) : null}
      </div>

            <div>
        <label htmlFor="password" className="text-sm font-medium">
          Password
        </label>
        <div className="relative">
          <input
            id="password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            aria-invalid={errors.password ? true : undefined}
            aria-describedby={errors.password ? "password-error" : undefined}
            className={`${inputClass} pr-20`}
          />
          <button
            type="button"
            onClick={() => setShowPassword((s) => !s)}
            aria-pressed={showPassword}
            className="absolute inset-y-0 right-0 mt-1 rounded-md px-3 text-sm font-medium underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-[var(--teal)]"
          >
            {showPassword ? "Hide" : "Show"}
          </button>
        </div>
        {errors.password ? (
          <p id="password-error" className="mt-1 text-sm font-medium text-[var(--danger)]">
            {errors.password}
          </p>
        ) : null}
        {/* under the box, on the right */}
        <div className="mt-2 flex justify-end">
          <Link
            href="/forgot-password"
            className="rounded-md text-sm font-medium underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-[var(--teal)]"
          >
            Forgot password?
          </Link>
        </div>
      </div>

      {formError ? (
        <p role="alert" className="font-medium text-[var(--danger)]">
          {formError}
        </p>
      ) : null}

      <button type="submit" disabled={busy} className={buttonClass}>
        {busy ? "Logging in..." : "Log in"}
      </button>

      <p className="text-center text-sm">
        No account yet?{" "}
        <Link
          href="/register"
          className="font-medium underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-[var(--teal)]"
        >
          Create one
        </Link>
      </p>
    </form>
  );
}