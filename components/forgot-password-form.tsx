"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

type Errors = Record<string, string>;

type ApiResponse = {
  ok?: boolean;
  user?: { registrationCompleted?: boolean };
  error?: { code?: string; message?: string; fields?: Record<string, string> };
};

const RESEND_SECONDS = 60;

const inputClass =
  "mt-1 block w-full rounded-md border border-[var(--rule)] bg-white px-3 py-2.5 text-base " +
  "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--teal)] " +
  "aria-[invalid=true]:border-[var(--danger)] read-only:bg-[var(--glass)]";

const buttonClass =
  "w-full rounded-md bg-[var(--ink)] px-5 py-3 text-base font-medium text-white auth-button" +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--teal)] " +
  "disabled:cursor-not-allowed disabled:opacity-50";

const linkButtonClass =
  "rounded-md text-sm font-medium underline underline-offset-4 " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--teal)] " +
  "disabled:no-underline disabled:opacity-60";

async function postJson(path: string, body: unknown) {
  const res = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  let json: ApiResponse | null = null;
  try {
    json = await res.json();
  } catch {}
  return { status: res.status, json };
}

function FieldError({ id, text }: { id: string; text?: string }) {
  if (!text) return null;
  return (
    <p id={id} className="mt-1 text-sm font-medium text-[var(--danger)]">
      {text}
    </p>
  );
}

export function ForgotPasswordForm() {
  const router = useRouter();
  const [step, setStep] = useState<"email" | "reset">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [changed, setChanged] = useState(false);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  async function sendCode(e?: React.FormEvent) {
    e?.preventDefault();
    if (busy || cooldown > 0) return;
    setBusy(true);
    setErrors({});
    setFormError("");
    try {
      const { status, json } = await postJson("/api/auth/password/send-code", { email });
      if (status === 200 && json?.ok) {
        setStep("reset");
        setCooldown(RESEND_SECONDS);
        setNotice(`If an account uses ${email.trim()}, we sent it a code. Look in spam if you don't see it.`);
        return;
      }
      if (json?.error?.fields) setErrors(json.error.fields);
      setFormError(json?.error?.message ?? `Could not send the code (server answered ${status}).`);
      if (status === 429) setCooldown(RESEND_SECONDS);
    } catch {
      setFormError("Could not reach the server. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  async function resetPassword(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setErrors({});
    setFormError("");
    try {
      const { status, json } = await postJson("/api/auth/password/reset", { email, code, password });
      if (status === 200 && json?.ok) {
        // the server signed them out, so they log in with the new password
        setChanged(true);
        return;
      }
      if (json?.error?.fields) setErrors(json.error.fields);
      setFormError(json?.error?.message ?? `Could not change the password (server answered ${status}).`);
    } catch {
      setFormError("Could not reach the server. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  function useDifferentEmail() {
    setStep("email");
    setCode("");
    setPassword("");
    setErrors({});
    setFormError("");
    setNotice("");
  }

  const alert = formError ? (
    
    <p role="alert" className="font-medium text-[var(--danger)]">
      {formError}
    </p>
  ) : null;

    // password changed: show the message for a bit, then go to login
  useEffect(() => {
    if (!changed) return;
    const t = setTimeout(() => router.replace("/login?reset=1"), 3000);
    return () => clearTimeout(t);
  }, [changed, router]);

  if (changed) {
    return (
      <div role="status" className="mt-6 rounded-lg border border-[var(--teal)] bg-white p-5">
        <div className="flex items-start gap-3">
          <svg aria-hidden="true" viewBox="0 0 20 20" className="mt-0.5 h-6 w-6 shrink-0 text-[var(--teal)]" fill="none" stroke="currentColor" strokeWidth="2.2">
            <path d="M4 10.5l4 4 8-9" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <div>
            <p className="text-lg font-semibold">Password changed successfully! Please log in to your account.</p>
            <p className="mt-1 text-sm">Taking you to the login page...</p>
          </div>
        </div>
        <button type="button" onClick={() => router.replace("/login?reset=1")} className={`${buttonClass} mt-4 sm:w-auto`}>
          Log in now
        </button>
      </div>
    );
  }

  if (step === "email") {
    return (
      <form onSubmit={sendCode} className="auth-step mt-6 space-y-5" noValidate>
        <p>Enter the email you registered with. We&apos;ll send you a code to set a new password.</p>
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
          <FieldError id="email-error" text={errors.email} />
        </div>
        {alert}
        <button type="submit" disabled={busy || !email.trim() || cooldown > 0} className={buttonClass}>
          {busy ? "Sending..." : cooldown > 0 ? `Send code (wait ${cooldown}s)` : "Send code"}
        </button>
        <p className="text-center text-sm">
          Remembered it?{" "}
          <Link href="/login" className="font-medium underline underline-offset-4">
            Log in
          </Link>
        </p>
      </form>
    );
  }

  return (
    <form onSubmit={resetPassword} className="auth-step mt-6 space-y-5" noValidate>
      <div className="rounded-md border border-[var(--rule)] bg-white p-4">
        <p role="status">{notice}</p>
        <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2">
          <button type="button" onClick={() => sendCode()} disabled={cooldown > 0 || busy} className={linkButtonClass}>
            {cooldown > 0 ? `Send a new code in ${cooldown}s` : "Send a new code"}
          </button>
          <button type="button" onClick={useDifferentEmail} className={linkButtonClass}>
            Use a different email
          </button>
        </div>
      </div>

      <div>
        <label htmlFor="code" className="text-sm font-medium">
          Code from your email
        </label>
        <input
          id="code"
          name="code"
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 10))}
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={10}
          aria-invalid={errors.code ? true : undefined}
          aria-describedby={errors.code ? "code-error" : undefined}
          className={`${inputClass} max-w-64 text-center text-2xl tracking-[0.3em]`}
          style={{ fontFamily: "var(--font-entry), ui-monospace, monospace" }}
        />
        <FieldError id="code-error" text={errors.code} />
      </div>

      <div>
        <label htmlFor="password" className="text-sm font-medium">
          New password
        </label>
        <div className="relative">
          <input
            id="password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            aria-invalid={errors.password ? true : undefined}
            aria-describedby={["password-hint", errors.password ? "password-error" : ""].filter(Boolean).join(" ")}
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
        <p id="password-hint" className="mt-1 text-sm">
            At least 8 characters, with a letter and a number.
        </p>
        <FieldError id="password-error" text={errors.password} />
      </div>

      {alert}
      <button type="submit" disabled={busy || code.length < 6 || !password} className={buttonClass}>
        {busy ? "Saving..." : "Set new password"}
      </button>
    </form>
  );
}