"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { inputClass, primaryButton, secondaryButton, sendJson } from "@/components/ui";
import type { CrewMember } from "@/lib/bookings/data";
import { formatDateTime } from "@/lib/bookings/status";
import { candidates, manila, nextFreeTime, optionsFor, problemsOf, suggestCrew, type JobNeeds, type StaffData } from "@/lib/dss";
import { byPerson } from "@/lib/workflow";
import type { Skill, Spot } from "@/lib/workflow/types";

const link = "font-medium underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--teal)]";

// Inside the date form: can we send people at this time?
export function CrewPreview({ need, data, atMs, nowMs, onUse }: { need: JobNeeds; data: StaffData; atMs: number; nowMs: number; onUse: (date: string, time: string) => void }) {
  const hasStaff = data.staff.some((s) => s.isActive);
  const ready = Number.isFinite(atMs) && atMs > nowMs && hasStaff;
  const crew = useMemo(() => (ready ? suggestCrew(atMs, need, data) : []), [ready, atMs, need, data]);
  const missing = crew.filter((c) => !c.pick);
  const next = useMemo(() => (missing.length ? nextFreeTime(atMs, need, data) : null), [missing.length, atMs, need, data]);

  if (!hasStaff) {
    return (
      <p className="text-sm">
        <Link href="/business/staff" className={link}>
          Add your staff
        </Link>{" "}
        to see who is free on this date.
      </p>
    );
  }
  if (!ready) return null;
  return (
    <div role="status" className={`rounded-lg p-3 text-sm ${missing.length ? "border border-[var(--ink)] bg-[var(--carbon)]" : "bg-[var(--glass)]"}`}>
      <p className="font-medium">{missing.length ? "Not enough staff at this time" : "Your staff can do this"}</p>
      <ul>
        {crew.map((c) => (
          <li key={c.spot.label} className="[overflow-wrap:anywhere]">
            {c.spot.label}: {c.pick ? c.pick.staff.name : c.why.toLowerCase()}
          </li>
        ))}
      </ul>
      {next ? (
        <button
          type="button"
          onClick={() => {
            const [d, t] = manila(next).split("T");
            onUse(d, t);
          }}
          className={`${secondaryButton} mt-2 text-left`}
        >
          Use the next free time, {formatDateTime(new Date(next).toISOString())}
        </button>
      ) : null}
    </div>
  );
}

type Row = Spot & { staffId: string; extra?: boolean };
const EXTRA: Spot = { skill: null, label: "Extra worker" };

export function CrewPanel({ need, data, at, now, saved, skills }: { need: JobNeeds; data: StaffData; at: string; now: string; saved: CrewMember[]; skills: Skill[] }) {
  const router = useRouter();
  const atMs = new Date(at).getTime();
  const suggestion = useMemo(() => suggestCrew(atMs, need, data), [atMs, need, data]);
  const suggested = (): Row[] => suggestion.map((s) => ({ ...s.spot, staffId: s.pick?.staff.id ?? "" }));
  const fromSaved = (): Row[] =>
    saved.map((c, i) => {
      const spot = need.spots.find((s) => s.label === c.label);
      // a second server, or a part this job does not ask for
      const extra = !spot || saved.findIndex((x) => x.label === c.label) !== i;
      return { ...(spot ?? { skill: c.skill === "any" ? null : c.skill, label: c.label }), staffId: c.staffId, extra };
    });
  const [rows, setRows] = useState<Row[]>(() => (saved.length ? fromSaved() : suggested()));
  const [editing, setEditing] = useState(saved.length === 0);
  const [sending, setSending] = useState(false);
  const [refreshing, startRefresh] = useTransition();
  const busy = sending || refreshing;
  const [error, setError] = useState("");
  // the server found a problem this page did not know about yet
  const [mustConfirm, setMustConfirm] = useState(false);
  const [addPart, setAddPart] = useState(skills[0]?.label ?? EXTRA.label);

  const short = suggestion.some((s) => !s.pick);
  const next = useMemo(() => (short ? nextFreeTime(Math.max(atMs, new Date(now).getTime()), need, data) : null), [short, atMs, now, need, data]);
  const everyone = useMemo(() => candidates(atMs, need, data), [atMs, need, data]);

  if (!data.staff.some((s) => s.isActive)) {
    return (
      <section aria-label="Crew" className="rounded-xl border border-dashed border-[var(--rule)] bg-white p-5">
        <h2 className="text-lg font-bold tracking-tight">Crew</h2>
        <p className="mt-2">
          <Link href="/business/staff" className={link}>
            Add your staff
          </Link>{" "}
          and the system will suggest who to send.
        </p>
      </section>
    );
  }

  const staffOf = (id: string) => data.staff.find((s) => s.id === id);
  const troubles = (id: string) => {
    const s = staffOf(id);
    return s ? problemsOf(s, atMs, need, data) : [];
  };
  const hasTrouble = rows.some((r) => r.staffId && troubles(r.staffId).length);

  async function save(list: Row[], anyway: boolean) {
    setSending(true);
    setError("");
    const crew = list.filter((r) => r.staffId).map((r) => ({ staffId: r.staffId, label: r.label }));
    const { json } = await sendJson("POST", `/api/business/bookings/${need.bookingId}/crew`, { crew, anyway });
    setSending(false);
    if (json?.ok) {
      // close the form together with the fresh data, so the old crew never shows
      startRefresh(() => {
        router.refresh();
        setEditing(false);
        setMustConfirm(false);
      });
      return;
    }
    setMustConfirm(json?.error?.code === "crew_problem");
    setError(json?.error?.message ?? "Could not save. Please try again.");
  }

  const change = (i: number, staffId: string) => {
    setMustConfirm(false);
    setError("");
    setRows((x) => x.map((r, n) => (n === i ? { ...r, staffId } : r)));
  };

  const alert = error ? (
    <p role="alert" className="font-medium text-[var(--danger)]">
      {error}
    </p>
  ) : null;

  const freeAgain = next ? (
    <p className="text-sm">
      The next time everyone needed is free: <strong>{formatDateTime(new Date(next).toISOString())}</strong>. You can offer it to the customer with &quot;Move the date&quot;.
    </p>
  ) : null;

  // ---------- saved crew ----------
  if (!editing) {
    const missing = need.spots.filter((s) => !saved.some((c) => c.label === s.label));
    return (
      <section aria-label="Crew" className={`rounded-xl border bg-white p-5 ${hasTrouble ? "border-[var(--danger)]" : "border-[var(--rule)]"}`}>
        <h2 className="text-lg font-bold tracking-tight">Crew</h2>
        <div className="mt-3 space-y-3">
          {alert}
          <ul className="space-y-3">
            {byPerson(saved).map((p) => {
              const trouble = troubles(p.id);
              const mine = rows.filter((r) => r.staffId === p.id);
              // someone free who can do all of this person's parts
              const other = trouble.length ? data.staff.find((s) => s.id === bestReplacement(mine, p.id)) : undefined;
              return (
                <li key={p.id} className="[overflow-wrap:anywhere]">
                  <span className="font-medium">{p.name}</span>
                  <span className="block text-sm">{p.parts}</span>
                  {trouble.map((t) => (
                    <span key={t.kind} className="block text-sm font-medium text-[var(--danger)]">
                      {t.text}
                    </span>
                  ))}
                  {other ? (
                    <button type="button" disabled={busy} onClick={() => save(rows.map((r) => (r.staffId === p.id ? { ...r, staffId: other.id } : r)), false)} className={`${secondaryButton} mt-2`}>
                      Replace with {other.name}
                    </button>
                  ) : trouble.length ? (
                    <span className="block text-sm">Nobody else is free for this.</span>
                  ) : null}
                </li>
              );
            })}
          </ul>
          {missing.length ? <p className="text-sm font-medium">Still needed: {missing.map((m) => m.label).join(", ")}</p> : null}
          {hasTrouble ? freeAgain : null}
          <button
            type="button"
            onClick={() => {
              // empty rows for the parts nobody was chosen for
              setRows((x) => [...x, ...missing.map((m) => ({ ...m, staffId: "" }))]);
              setEditing(true);
            }}
            className={secondaryButton}
          >
            Change the crew
          </button>
        </div>
      </section>
    );
  }

  function bestReplacement(mine: Row[], leaving: string): string | undefined {
    const lists = mine.map((r) =>
      optionsFor(r, atMs, need, data)
        .filter((o) => o.ok && o.staff.id !== leaving && !rows.some((x) => x.staffId === o.staff.id))
        .map((o) => o.staff.id)
    );
    return lists[0]?.find((id) => lists.every((l) => l.includes(id)));
  }

  // ---------- choose the crew ----------
  return (
    <section aria-label="Crew" className="rounded-xl border border-[var(--ink)] bg-white p-5 shadow-[0_0_0_3px_var(--carbon)]">
      <h2 className="text-lg font-bold tracking-tight">Choose the crew</h2>
      <p className="mt-1 text-sm">The system picked who is free and fits best. You can change anyone.</p>
      <div className="mt-4 space-y-4">
        {rows.map((r, i) => {
          const options = optionsFor(r, atMs, need, data);
          const picked = options.find((o) => o.staff.id === r.staffId);
          const sug = suggestion.find((s) => s.spot.label === r.label && !r.extra);
          const isSuggested = !!r.staffId && sug?.pick?.staff.id === r.staffId;
          const gone = r.staffId && !picked ? staffOf(r.staffId) : undefined;
          const bad = gone || (picked && !picked.ok && !isSuggested);
          return (
            <div key={`${r.label}-${i}`}>
              <div className="flex items-center justify-between gap-3">
                <label htmlFor={`crew-${i}`} className="text-sm font-medium [overflow-wrap:anywhere]">
                  {r.label}
                </label>
                {r.extra ? (
                  <button type="button" onClick={() => setRows((x) => x.filter((_, n) => n !== i))} className={`${link} min-h-11 text-sm`}>
                    Remove<span className="sr-only"> {r.label}</span>
                  </button>
                ) : null}
              </div>
              <select id={`crew-${i}`} value={r.staffId} onChange={(e) => change(i, e.target.value)} aria-describedby={`crew-${i}-why`} className={inputClass}>
                <option value="">Nobody</option>
                {gone ? <option value={gone.id}>{gone.name}</option> : null}
                {options.some((o) => o.ok) ? (
                  <optgroup label="Free">
                    {options
                      .filter((o) => o.ok)
                      .map((o) => (
                        <option key={o.staff.id} value={o.staff.id}>
                          {o.staff.name} ({o.text})
                        </option>
                      ))}
                  </optgroup>
                ) : null}
                {options.some((o) => !o.ok) ? (
                  <optgroup label="Not a match">
                    {options
                      .filter((o) => !o.ok)
                      .map((o) => (
                        <option key={o.staff.id} value={o.staff.id}>
                          {o.staff.name} ({o.text})
                        </option>
                      ))}
                  </optgroup>
                ) : null}
              </select>
              <p id={`crew-${i}-why`} className={`mt-1 text-sm ${bad ? "font-medium text-[var(--danger)]" : ""}`}>
                {!r.staffId ? (sug && !sug.pick ? `${sug.why}.` : "") : isSuggested ? `Suggested. ${sug.why}.` : gone ? "No longer on your staff." : picked ? `${picked.ok ? "Free, " : ""}${picked.text}.` : ""}
              </p>
            </div>
          );
        })}

        {short ? freeAgain : null}

        <div className="flex flex-wrap items-end gap-3 border-t border-[var(--rule)] pt-4">
          <div className="min-w-40 flex-1">
            <label htmlFor="crew-add" className="text-sm font-medium">
              Need more people?
            </label>
            <select id="crew-add" value={addPart} onChange={(e) => setAddPart(e.target.value)} className={inputClass}>
              {[...skills.map((s) => s.label), EXTRA.label].map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={() => {
              const skill = skills.find((s) => s.label === addPart)?.key ?? null;
              const spot: Spot = { skill, label: addPart };
              // start with the best person who is not in the crew yet
              const best = optionsFor(spot, atMs, need, data).find((o) => o.ok && !rows.some((r) => r.staffId === o.staff.id));
              setRows((x) => [...x, { ...spot, staffId: best?.staff.id ?? "", extra: true }]);
            }}
            className={secondaryButton}
          >
            Add
          </button>
        </div>

        <details>
          <summary className={`${link} flex min-h-11 cursor-pointer items-center`}>See everyone</summary>
          <ul className="divide-y divide-[var(--rule)] text-sm">
            {everyone.map((c) => (
              <li key={c.staff.id} className="py-2 [overflow-wrap:anywhere]">
                <span className="font-medium">{c.staff.name}</span>: {c.problems.length ? c.problems.map((p) => p.text).join(". ") : `Free, ${c.notes.join(", ")}`}
                {skills.length ? <span className="block">Can do: {skills.filter((s) => c.staff.skills.includes(s.key)).map((s) => s.label + (c.staff.bestAt === s.key ? " (best)" : "")).join(", ") || "nothing ticked"}</span> : null}
              </li>
            ))}
          </ul>
        </details>

        {alert}
        <div className="flex flex-wrap gap-3">
          <button type="button" disabled={busy || !rows.some((r) => r.staffId)} onClick={() => save(rows, hasTrouble || mustConfirm)} className={primaryButton}>
            {busy ? "Saving..." : hasTrouble || mustConfirm ? "Save anyway" : "Save this crew"}
          </button>
          {saved.length ? (
            <button type="button" disabled={busy} onClick={() => { setRows(suggested()); setMustConfirm(false); setError(""); }} className={secondaryButton}>
              Use the suggestion
            </button>
          ) : null}
        </div>
      </div>
    </section>
  );
}