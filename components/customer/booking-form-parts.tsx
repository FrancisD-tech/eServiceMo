"use client";

import Link from "next/link";
import { useState } from "react";
import { AddressFields } from "@/components/address-fields";
import { BusinessLogo } from "@/components/business-logo";
import { LocationPicker } from "@/components/location-picker";
import { FieldError, inputClass } from "@/components/ui";
import { DAY_SHORT, formatWorkingDays, timeSlots, type Policies } from "@/lib/bookings/policies";
import { addDays, dayOfWeek, formatDateLong, formatTime12 } from "@/lib/bookings/status";
import { BOOKING_DAYS_AHEAD } from "@/lib/bookings/validation";
import type { Pin } from "@/lib/geo";
import { formatAddress } from "@/lib/locations";

// Parts shared by the three booking forms (one service, beauty, catering).

export type Where = { addressLine: string; barangay: string; municipality: string; province: string };
export type Errors = Record<string, string>;

const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--teal)]";
export const textButton = `min-h-11 font-medium underline underline-offset-4 ${focus}`;
export const formGrid = "grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]";

const STYLE = `
  @keyframes order-paper { from { opacity: 0; transform: translateY(24px) rotate(-1.5deg); } }
  @keyframes ink-in { from { clip-path: inset(0 100% 0 0); } to { clip-path: inset(0 -4px 0 0); } }
  @media (prefers-reduced-motion: no-preference) {
    .order-paper { animation: order-paper 0.5s cubic-bezier(0.2, 0.8, 0.2, 1) both; }
    .ink-in { animation: ink-in 0.35s ease-out both; }
  }
`;

// The dark area under the top bar
export function FormTop({ business, title, note }: { business: { id: string; name: string; logoPath: string | null; tradeSlug: string | null }; title: string; note: string }) {
  return (
    <div className="mx-auto max-w-5xl px-4 pb-9 pt-3 sm:px-6 lg:pb-16">
      <Link href={`/businesses/${business.id}`} className="inline-flex min-h-11 items-center gap-1.5 font-medium text-white/90 underline-offset-4 [overflow-wrap:anywhere] hover:underline focus-visible:outline-2 focus-visible:outline-[var(--carbon)]">
        <svg aria-hidden="true" viewBox="0 0 20 20" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 4l-6 6 6 6" />
        </svg>
        Back to {business.name}
      </Link>
      {/* the paper on the right starts inside this area, so leave room for it */}
      <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-6 lg:pr-[25rem]">
        <BusinessLogo path={business.logoPath} tradeSlug={business.tradeSlug} className="h-16 w-16 rounded-lg sm:h-20 sm:w-20" />
        <div className="min-w-0">
          <h1 className="text-3xl font-extrabold leading-[1.08] tracking-[-0.03em] [overflow-wrap:anywhere] sm:text-4xl">{title}</h1>
          <p className="mt-2 max-w-[34rem] text-white/85">{note}</p>
        </div>
      </div>
    </div>
  );
}

// One part of the form: a title and its fields
export function Part({ id, title, note, action, children }: { id: string; title: string; note?: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section aria-labelledby={`${id}-h`} className="border-t-2 border-dashed border-[var(--rule)] px-5 py-7 first:border-t-0 sm:px-7">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h2 id={`${id}-h`} className="text-2xl font-extrabold tracking-tight">
          {title}
        </h2>
        {action}
      </div>
      {note ? <p className="mt-1">{note}</p> : null}
      {children}
    </section>
  );
}

// The next open days as buttons, or any other date and the time.
// children: more fields in the same grid (guests and occasion for catering)
export function WhenFields({
  policies,
  today,
  date,
  time,
  errors,
  onDate,
  onTime,
  dateLabel = "Date",
  timeLabel = "Time",
  children,
}: {
  policies: Policies;
  today: string;
  date: string;
  time: string;
  errors: Errors;
  onDate: (v: string) => void;
  onTime: (v: string) => void;
  dateLabel?: string;
  timeLabel?: string;
  children?: React.ReactNode;
}) {
  const nextOpen = Array.from({ length: 21 }, (_, i) => addDays(today, i))
    .filter((d) => policies.workingDays.includes(dayOfWeek(d)))
    .slice(0, 6);
  // say it right away, not only after Send
  const closed = date && !policies.workingDays.includes(dayOfWeek(date)) ? "The business is closed on that day. Choose another date." : "";
  const dateError = errors.preferredDate || closed;
  return (
    <>
      <p className="mt-1">
        Open {formatWorkingDays(policies.workingDays).replace("Every", "every")}, {formatTime12(policies.opensAt)} to {formatTime12(policies.closesAt)}.
      </p>
      <div role="group" aria-label="Next open days" className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-6">
        {nextOpen.map((d) => {
          const on = d === date;
          return (
            <button
              key={d}
              type="button"
              aria-pressed={on}
              aria-label={formatDateLong(d)}
              onClick={() => onDate(d)}
              className={`rounded border py-2 text-center transition-colors ${focus} ${on ? "border-[var(--ink)] bg-[var(--carbon)]" : "border-[var(--rule)] bg-white hover:border-[var(--ink)]"}`}
            >
              <span className="block text-sm">{d === today ? "Today" : DAY_SHORT[dayOfWeek(d)]}</span>
              <span className="block text-2xl font-extrabold leading-tight tabular-nums">{Number(d.slice(8))}</span>
              <span className="block text-sm">{new Intl.DateTimeFormat("en-PH", { month: "short", timeZone: "UTC" }).format(new Date(`${d}T12:00:00Z`))}</span>
            </button>
          );
        })}
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="preferredDate" className="text-sm font-medium">
            {dateLabel}
          </label>
          <input
            id="preferredDate"
            type="date"
            min={today}
            max={addDays(today, BOOKING_DAYS_AHEAD)}
            value={date}
            onChange={(e) => onDate(e.target.value)}
            aria-invalid={dateError ? true : undefined}
            aria-describedby={dateError ? "preferredDate-error" : undefined}
            className={inputClass}
          />
          <FieldError id="preferredDate-error" text={dateError} />
        </div>
        <div>
          <label htmlFor="preferredTime" className="text-sm font-medium">
            {timeLabel}
          </label>
          <select id="preferredTime" value={time} onChange={(e) => onTime(e.target.value)} aria-invalid={errors.preferredTime ? true : undefined} aria-describedby={errors.preferredTime ? "preferredTime-error" : undefined} className={inputClass}>
            <option value="">Choose a time</option>
            {timeSlots(policies.opensAt, policies.closesAt).map((t) => (
              <option key={t} value={t}>
                {formatTime12(t)}
              </option>
            ))}
          </select>
          <FieldError id="preferredTime-error" text={errors.preferredTime} />
        </div>
        {children}
      </div>
    </>
  );
}

// A complete address, so it can be shown in one line
export const addressDone = (w: Where) => [w.addressLine, w.barangay, w.municipality, w.province].every((x) => x.trim());

// The place. It starts with the customer's home address in one line; "Change" opens the map and the fields.
export function WherePart({
  title,
  changeWhat,
  pinId,
  pinHint,
  noPin,
  where,
  pin,
  landmark,
  landmarkExample,
  errors,
  onWhere,
  onPin,
  onLandmark,
  clearError,
  children,
}: {
  title: string;
  changeWhat: string;
  pinId: string;
  pinHint: string;
  // shown while there is no map pin
  noPin: string;
  where: Where;
  pin: Pin | null;
  landmark: string;
  landmarkExample: string;
  errors: Errors;
  onWhere: (w: Partial<Where>) => void;
  onPin: (p: Pin | null) => void;
  onLandmark: (v: string) => void;
  clearError: (...keys: string[]) => void;
  children?: React.ReactNode;
}) {
  const [edit, setEdit] = useState(!addressDone(where));
  const open = edit || ["addressLine", "barangay", "municipality", "province", "pin"].some((k) => errors[k]);
  return (
    <Part
      id="where"
      title={title}
      action={
        open ? null : (
          <button type="button" onClick={() => setEdit(true)} className={textButton}>
            Change<span className="sr-only"> {changeWhat}</span>
          </button>
        )
      }
    >
      {open ? (
        <div className="mt-3 space-y-4">
          <LocationPicker
            id={pinId}
            area="anywhere"
            label="Map pin"
            hint={pinHint}
            value={pin}
            error={errors.pin}
            onPick={(p, found) => {
              onPin(p);
              // only what the map found; the rest stays as typed
              const next: Partial<Where> = {};
              if (found.addressLine) next.addressLine = found.addressLine;
              if (found.barangay !== null) next.barangay = found.barangay;
              if (found.town) next.municipality = found.town;
              if (found.province) next.province = found.province;
              onWhere(next);
              clearError("pin", ...Object.keys(next));
            }}
            onClear={() => onPin(null)}
          />
          <AddressFields
            values={where}
            errors={errors}
            onChange={(name, val) => {
              onWhere({ [name]: val });
              clearError(name);
            }}
          />
        </div>
      ) : (
        <div className="mt-2">
          <p className="text-lg [overflow-wrap:anywhere]">{formatAddress(where)}</p>
          <p className="text-sm">{pin ? "Pinned on the map" : noPin}</p>
        </div>
      )}
      <div className="mt-5">
        <label htmlFor="landmark" className="text-sm font-medium">
          Landmark (optional)
        </label>
        <input
          id="landmark"
          maxLength={120}
          value={landmark}
          onChange={(e) => {
            onLandmark(e.target.value);
            clearError("landmark");
          }}
          placeholder={landmarkExample}
          aria-invalid={errors.landmark ? true : undefined}
          aria-describedby={errors.landmark ? "landmark-error" : undefined}
          className={inputClass}
        />
        <FieldError id="landmark-error" text={errors.landmark} />
      </div>
      {children}
    </Part>
  );
}

// One written line on the paper. Empty lines wait to be filled in.
function Written({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid grid-cols-[4rem_minmax(0,1fr)] items-baseline gap-2">
      <dt className="text-sm">{label}</dt>
      <dd className="min-h-7 border-b border-dashed border-[var(--ink)]/40 font-medium [overflow-wrap:anywhere]">
        {/* the key plays the writing again when the value changes */}
        {value ? (
          <span key={value} className="ink-in block">
            {value}
          </span>
        ) : (
          <span className="sr-only">Not filled in yet</span>
        )}
      </dd>
    </div>
  );
}

export function Amount({ label, detail, amount }: { label: string; detail?: string | null; amount: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="min-w-0">
        <span className="block break-words">{label}</span>
        {detail ? <span className="block text-sm">{detail}</span> : null}
      </dt>
      <dd className="max-w-[60%] shrink-0 text-right tabular-nums">{amount}</dd>
    </div>
  );
}

// The request on paper: it fills in while the customer answers. It has the Send button.
// amounts: <Amount> lines. totalNote: a short line under the total.
export function OrderPaper({
  date,
  time,
  where,
  total,
  totalNote,
  amounts,
  warning,
  error,
  busy,
  sendNote,
  policyNode,
}: {
  date: string;
  time: string;
  where: Where;
  total: string;
  totalNote: string;
  amounts: React.ReactNode;
  warning?: React.ReactNode;
  error: string;
  busy: boolean;
  sendNote: string;
  policyNode: React.ReactNode;
}) {
  const when = [date ? formatDateLong(date) : "", time ? formatTime12(time) : ""].filter(Boolean).join(", ");
  return (
    <aside aria-labelledby="sum-h" className="order-paper relative mb-4 mr-4 lg:sticky lg:top-24 lg:-mt-32">
      <style>{STYLE}</style>
      <div aria-hidden="true" className="absolute inset-0 translate-x-4 translate-y-3 rotate-1 rounded bg-[var(--pink)]" />
      <div aria-hidden="true" className="absolute inset-0 translate-x-2 translate-y-1.5 rotate-[0.5deg] rounded bg-[var(--carbon)]" />
      <div className="relative rounded border border-[var(--rule)] bg-white p-5 sm:p-6">
        <h2 id="sum-h" className="border-b-2 border-[var(--ink)] pb-3 text-lg font-bold tracking-tight">
          Your request
        </h2>
        <dl className="mt-3 space-y-2">
          <Written label="When" value={when} />
          <Written label="Where" value={addressDone(where) ? formatAddress(where) : ""} />
        </dl>
        <dl className="mt-5 space-y-2">{amounts}</dl>
        <div className="mt-4 border-t-2 border-dashed border-[var(--rule)] pt-4">
          <p>Estimated total</p>
          <p className="text-3xl font-extrabold tracking-tight tabular-nums [overflow-wrap:anywhere]" aria-live="polite">
            {total}
          </p>
          <p className="mt-1 text-sm">{totalNote}</p>
        </div>
        {warning}
        {error ? (
          <p role="alert" className="mt-4 font-medium text-[var(--danger)]">
            {error}
          </p>
        ) : null}
        <button type="submit" disabled={busy} className={`mt-5 flex min-h-12 w-full items-center justify-center rounded-md bg-[var(--ink)] px-5 font-semibold text-white transition-colors hover:bg-[var(--teal)] disabled:cursor-not-allowed disabled:opacity-50 ${focus}`}>
          {busy ? "Sending..." : "Send request"}
        </button>
        <p className="mt-2 text-sm">{sendNote}</p>
        <details className="group mt-4 border-t border-[var(--rule)] pt-2">
          <summary className={`flex min-h-11 cursor-pointer list-none items-center justify-between font-medium ${focus} [&::-webkit-details-marker]:hidden`}>
            Business policies
            <svg aria-hidden="true" viewBox="0 0 20 20" className="h-4 w-4 transition-transform group-open:rotate-180 motion-reduce:transition-none" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M5 8l5 5 5-5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </summary>
          <div className="pb-1 pt-2 text-sm">{policyNode}</div>
        </details>
      </div>
    </aside>
  );
}