"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { FieldError, inputClass, primaryButton, sendJson } from "@/components/ui";
import type { PhoneCodeState } from "@/lib/customer/phone-code";
import { formatPhMobile } from "@/lib/phone";

// Send code, then type it. The text can be slow, so the code can be typed later:
// the page remembers that a code was sent.

// how many minutes the code still works
const minutesUntil = (iso: string) => Math.max(0, Math.ceil((Date.parse(iso) - Date.now()) / 60_000));

// 125 -> 2:05
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

export function PhoneCodeForm({ phone, state, refreshWhenDone = false }: { phone: string; state: PhoneCodeState; refreshWhenDone?: boolean }) {
  const router = useRouter();
  const [expiresAt, setExpiresAt] = useState(state.expiresAt);
  const [wait, setWait] = useState(state.waitSeconds);
  const [left, setLeft] = useState(state.leftToday);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState<"send" | "check" | null>(null);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  // count down the minutes while the page is open
  const [minutes, setMinutes] = useState<number | null>(null);
  useEffect(() => {
    if (!expiresAt) return;
    const update = () => setMinutes(minutesUntil(expiresAt));
    const first = setTimeout(update, 0);
    const timer = setInterval(update, 5000);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [expiresAt]);

  async function send() {
    if (busy) return;
    setBusy("send");
    setError("");
    const { json } = await sendJson("POST", "/api/customer/phone/send-code", {});
    setBusy(null);
    if (json?.ok) {
      setExpiresAt((json as { expiresAt?: string }).expiresAt ?? null);
      setWait(180);
      setLeft((n) => Math.max(0, n - 1));
      setCode("");
      return;
    }
    if (json?.error?.code === "too_many") setLeft(0);
    setError(json?.error?.message ?? "The code could not be sent. Please try again.");
  }

  async function check(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (!/^\d{6}$/.test(code)) return setError("Type the 6 digits from the text.");
    setBusy("check");
    setError("");
    const { json } = await sendJson("POST", "/api/customer/phone/verify-code", { code });
    setBusy(null);
    if (json?.ok) {
      setDone(true);
    // show it in the bell right away
      window.dispatchEvent(new Event("check-notifications"));
      if (refreshWhenDone) router.refresh();
      return;
    }
    // this code is finished, so show the Send button again
    if (["no_code", "expired", "too_many_tries"].includes(json?.error?.code ?? "")) setExpiresAt(null);
    setError(json?.error?.message ?? "The code could not be checked. Please try again.");
  }

  if (done) {
    return (
      <p role="status" className="font-medium text-[var(--teal)]">
        {formatPhMobile(phone)} is confirmed. Thank you!
      </p>
    );
  }

  const sendAgain =
    left <= 0 ? (
      <p className="text-sm">You can get another code tomorrow.</p>
    ) : wait > 0 ? (
      <p className="text-sm">
        {expiresAt ? "No text yet? " : ""}You can send another code in <span className="tabular-nums">{clock(wait)}</span>.
      </p>
    ) : null;

  return (
    <div className="space-y-3">
      {state.testMode ? (
        <p className="rounded-md bg-[var(--carbon)] px-3 py-2 text-sm font-medium">Test mode: no text is sent. The code shows in the VS Code terminal.</p>
      ) : null}

      {expiresAt ? (
        <form onSubmit={check} noValidate className="space-y-3">
          <p role="status">
            {state.testMode ? (
              <>We made a code for {formatPhMobile(phone)}.</>
            ) : (
              <>
                We texted a code to {formatPhMobile(phone)}. It comes from <strong>UNISOFT OTP</strong>, the company that sends our texts, and may take a few minutes.
              </>
            )}
          </p>
          {minutes === null ? null : (
            <p className="text-sm">{minutes > 0 ? `It works for ${minutes} more ${minutes === 1 ? "minute" : "minutes"}.` : "This code has expired. Send a new one."}</p>
          )}
          <div className="max-w-[14rem]">
            <label htmlFor="phoneCode" className="text-sm font-medium">
              6-digit code
            </label>
            <input
              id="phoneCode"
              inputMode="numeric"
              autoComplete="one-time-code"
              value={code}
              onChange={(e) => {
                setCode(e.target.value.replace(/\D/g, "").slice(0, 6));
                setError("");
              }}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? "phoneCode-error" : undefined}
              className={`${inputClass} text-xl tracking-[0.3em] tabular-nums`}
            />
          </div>
          <FieldError id="phoneCode-error" text={error} />
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <button type="submit" disabled={busy !== null} className={primaryButton}>
              {busy === "check" ? "Checking..." : "Confirm number"}
            </button>
            {sendAgain ?? (
              <button type="button" onClick={send} disabled={busy !== null} className="min-h-11 text-sm font-medium underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-[var(--teal)] disabled:opacity-50">
                {busy === "send" ? "Sending..." : "Send a new code"}
              </button>
            )}
          </div>
        </form>
      ) : (
        <>
          <FieldError id="phoneCode-error" text={error} />
          {sendAgain ?? (
            <button type="button" onClick={send} disabled={busy !== null} className={primaryButton}>
              {busy === "send" ? "Sending..." : "Send code"}
            </button>
          )}
        </>
      )}
    </div>
  );
}

// The box on the customer's booking page.
export function PhoneCodeCard({ phone, state }: { phone: string; state: PhoneCodeState }) {
  return (
    <section aria-labelledby="phone-code-h" className="rounded-xl border border-[var(--rule)] bg-white p-5">
      <h2 id="phone-code-h" className="text-lg font-bold tracking-tight">
        Confirm your number
      </h2>
      <p className="mb-3 mt-1">
        This helps the business know they can reach you at {formatPhMobile(phone)}. Your booking is already sent, so you can also do this later.
      </p>
      <PhoneCodeForm phone={phone} state={state} />
    </section>
  );
}