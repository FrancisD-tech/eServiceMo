"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { FieldError, dangerButton, inputClass, primaryButton, secondaryButton, sendJson } from "@/components/ui";

const EFFECTS = {
  customer: ["They can't make new bookings or accept a quotation.", "Their confirmed bookings continue."],
  business: ["It is hidden and gets no new bookings.", "Bookings with a payment already sent continue.", "Bookings with no payment yet are on hold. The customers are told and can cancel."],
};
const box = "flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border px-3 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--teal)]";

// a request to come back that waits for an answer
export type PendingRequest = { id: string; message: string; sentAt: string; files: { url: string | null; isPdf: boolean }[] };
// only for a business with an expired permit. canRenewUntil = still has time
export type ExpiredPermit = { reason: string; canRenewUntil: string | null };

// Suspend with a reason, answer a request, or bring back.
export function SuspendPanel({
  kind,
  id,
  name,
  suspended,
  reason,
  request,
  expired,
}: {
  kind: "customer" | "business";
  id: string;
  name: string;
  suspended: boolean;
  reason: string | null;
  request: PendingRequest | null;
  expired: ExpiredPermit | null;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [cause, setCause] = useState<"permit" | "other">(expired ? "permit" : "other");
  const [why, setWhy] = useState(expired?.reason ?? "");
  const [answering, setAnswering] = useState(false);
  const [answer, setAnswer] = useState("");
  const [fieldError, setFieldError] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const [refreshing, startRefresh] = useTransition();
  const busy = sending || refreshing;

  async function send(path: string, body: Record<string, unknown>) {
    if (busy) return;
    setSending(true);
    setError("");
    const { json } = await sendJson("POST", path, body);
    setSending(false);
    if (json?.ok) return startRefresh(() => router.refresh());
    setError(json?.error?.fields?.reason ?? json?.error?.message ?? "Could not save. Please try again.");
  }
  const suspend = () => (why.trim().length < 5 ? setFieldError("Write the reason, at least 5 characters.") : send("/api/admin/suspend", { kind, id, suspend: true, reason: why, cause }));
  const bringBack = () => send("/api/admin/suspend", { kind, id, suspend: false });
  const notYet = () => (answer.trim().length < 5 ? setFieldError("Write what is still missing, at least 5 characters.") : send("/api/admin/review-request", { id: request?.id, answer }));

  const alert = error ? (
    <p role="alert" className="mt-3 font-medium text-[var(--danger)]">
      {error}
    </p>
  ) : null;

  if (suspended) {
    return (
      <section aria-labelledby="sus-h" className="rounded-xl border border-[var(--danger)] bg-white p-5">
        <h2 id="sus-h" className="text-lg font-bold tracking-tight">
          Suspended
        </h2>
        {reason ? <p className="mt-2 [overflow-wrap:anywhere]">Reason: {reason}</p> : null}
        {request ? (
          <div className="mt-4 rounded-lg bg-[var(--carbon)] p-4">
            <p className="font-semibold">They ask to come back</p>
            <p className="text-sm">Sent {request.sentAt}</p>
            <p className="mt-2 whitespace-pre-line [overflow-wrap:anywhere]">{request.message}</p>
            {request.files.length ? (
              <ul className="mt-3 flex flex-wrap gap-2">
                {request.files.map((f, i) => (
                  <li key={i}>
                    {f.url ? (
                      <a href={f.url} target="_blank" rel="noopener noreferrer" className="block rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--teal)]">
                        {f.isPdf ? (
                          <span className="flex h-20 w-24 items-center justify-center rounded-md border border-[var(--rule)] bg-white text-sm font-medium underline underline-offset-4">Open PDF</span>
                        ) : (
                          // signed links change every load, so a plain <img> is used
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={f.url} alt={`Document ${i + 1}`} className="h-20 w-24 rounded-md border border-[var(--rule)] bg-white object-cover" />
                        )}
                        <span className="sr-only">(opens in a new tab)</span>
                      </a>
                    ) : (
                      <span className="flex h-20 w-24 items-center justify-center rounded-md border border-dashed border-[var(--rule)] bg-white p-1 text-center text-xs">Could not open</span>
                    )}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}
        {request && answering ? (
          <div className="mt-4">
            <label htmlFor="answer" className="text-sm font-medium">
              What is still missing? (they see this)
            </label>
            <textarea
              id="answer"
              rows={3}
              maxLength={300}
              value={answer}
              onChange={(e) => {
                setAnswer(e.target.value);
                setFieldError("");
              }}
              aria-invalid={fieldError ? true : undefined}
              aria-describedby={fieldError ? "answer-error" : undefined}
              className={inputClass}
            />
            <FieldError id="answer-error" text={fieldError} />
            <div className="mt-3 flex flex-wrap gap-3">
              <button type="button" disabled={busy} onClick={notYet} className={dangerButton}>
                {busy ? "Saving..." : "Send answer"}
              </button>
              <button type="button" disabled={busy} onClick={() => setAnswering(false)} className={secondaryButton}>
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-4 flex flex-wrap gap-3">
            <button type="button" disabled={busy} onClick={bringBack} className={primaryButton}>
              {busy ? "Saving..." : "Bring back"}
            </button>
            {request ? (
              <button type="button" disabled={busy} onClick={() => setAnswering(true)} className={secondaryButton}>
                Not yet...
              </button>
            ) : null}
          </div>
        )}
        {alert}
      </section>
    );
  }

  return (
    <section aria-labelledby="sus-h" className="rounded-xl border border-[var(--rule)] bg-white p-5">
      <h2 id="sus-h" className="text-lg font-bold tracking-tight">
        Suspend this {kind}
      </h2>
      <ul className="mt-2 list-disc space-y-1 pl-5">
        {EFFECTS[kind].map((e) => (
          <li key={e}>{e}</li>
        ))}
      </ul>
      {open ? (
        <div className="mt-4 space-y-4">
          {kind === "business" ? (
            <fieldset>
              <legend className="text-sm font-medium">Why?</legend>
              <div className="mt-1 grid gap-2">
                {(["permit", "other"] as const).map((c) => (
                  <label key={c} className={`${box} ${cause === c ? "border-[var(--ink)] bg-[var(--glass)]" : "border-[var(--rule)]"}`}>
                    <input
                      type="radio"
                      name="cause"
                      checked={cause === c}
                      onChange={() => {
                        setCause(c);
                        setFieldError("");
                        // fill in or clear the ready text, but keep what the admin typed
                        const ready = expired?.reason ?? "";
                        if (c === "permit" && !why.trim()) setWhy(ready);
                        if (c === "other" && why === ready) setWhy("");
                      }}
                      className="h-5 w-5 shrink-0 accent-[var(--teal)]"
                    />
                    {c === "permit" ? "Business permit" : "Another reason"}
                  </label>
                ))}
              </div>
              {cause === "permit" ? <p className="mt-2 text-sm">It comes back by itself when you approve the renewed permit.</p> : null}
              {cause === "permit" && expired?.canRenewUntil ? <p className="mt-2 text-sm font-medium text-[var(--danger)]">They can still renew until {expired.canRenewUntil}.</p> : null}
            </fieldset>
          ) : null}
          <div>
            <label htmlFor="why" className="text-sm font-medium">
              Reason ({kind === "business" ? "the owner" : "the customer"} sees this)
            </label>
            <textarea
              id="why"
              rows={3}
              maxLength={300}
              value={why}
              onChange={(e) => {
                setWhy(e.target.value);
                setFieldError("");
              }}
              aria-invalid={fieldError ? true : undefined}
              aria-describedby={fieldError ? "why-error" : undefined}
              className={inputClass}
            />
            <FieldError id="why-error" text={fieldError} />
          </div>
          <div className="flex flex-wrap gap-3">
            <button type="button" disabled={busy} onClick={suspend} className={dangerButton}>
              {busy ? "Saving..." : "Suspend"}
              <span className="sr-only"> {name}</span>
            </button>
            <button type="button" disabled={busy} onClick={() => setOpen(false)} className={secondaryButton}>
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <button type="button" onClick={() => setOpen(true)} className={`${dangerButton} mt-4`}>
          Suspend...
        </button>
      )}
      {alert}
    </section>
  );
}