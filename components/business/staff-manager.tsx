"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { FieldError, inputClass, primaryButton, secondaryButton, sendJson } from "@/components/ui";
import { DAY_NAMES, DAY_SHORT, formatWorkingDays } from "@/lib/bookings/policies";
import { formatDateLong, formatTime12 } from "@/lib/bookings/status";
import type { StaffData, StaffMember } from "@/lib/dss";
import type { Skill } from "@/lib/workflow/types";

type Hours = StaffData["hours"];
type Errors = Record<string, string>;
const link = "min-h-11 font-medium underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--teal)]";

// null = saved, or the errors to show
async function post(body: Record<string, unknown>): Promise<Errors | null> {
  const { json } = await sendJson("POST", "/api/business/staff", body);
  if (json?.ok) return null;
  return json?.error?.fields ?? { form: json?.error?.message ?? "Could not save. Please try again." };
}

function StaffForm({ staff, skills, hours, onDone, onCancel }: { staff?: StaffMember; skills: Skill[]; hours: Hours; onDone: () => void; onCancel: () => void }) {
  const id = staff?.id ?? "new";
  const [name, setName] = useState(staff?.name ?? "");
  const [ticked, setTicked] = useState<string[]>(staff?.skills.filter((k) => skills.some((s) => s.key === k)) ?? []);
  const [bestAt, setBestAt] = useState(staff?.bestAt ?? "");
  const [own, setOwn] = useState(!!staff?.workingDays);
  const [days, setDays] = useState(staff?.workingDays ?? hours.workingDays);
  const [startsAt, setStartsAt] = useState(staff?.startsAt ?? hours.opensAt);
  const [endsAt, setEndsAt] = useState(staff?.endsAt ?? hours.closesAt);
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);
  const err = (k: string) => (errors[k] ? `${id}-${k}-error` : undefined);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    const found = await post({
      action: "save",
      id: staff?.id,
      name,
      skills: ticked,
      bestAt: ticked.includes(bestAt) ? bestAt : null,
      workingDays: own ? days : null,
      startsAt: own ? startsAt : null,
      endsAt: own ? endsAt : null,
    });
    setBusy(false);
    if (found) setErrors(found);
    else onDone();
  }

  const box = "flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border px-3 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--teal)]";
  return (
    <form onSubmit={submit} onChange={() => setErrors({})} noValidate className="space-y-5">
      <div>
        <label htmlFor={`${id}-name`} className="text-sm font-medium">
          Name
        </label>
        <input id={`${id}-name`} maxLength={80} value={name} onChange={(e) => setName(e.target.value)} aria-invalid={errors.name ? true : undefined} aria-describedby={err("name")} className={inputClass} />
        <p className="mt-1 text-sm">Customers see this name when the worker is sent to them.</p>
        <FieldError id={`${id}-name-error`} text={errors.name} />
      </div>
      {skills.length ? (
        <fieldset aria-describedby={err("skills")}>
          <legend className="text-sm font-medium">What can they do?</legend>
          <div className="mt-1 grid gap-2 sm:grid-cols-2">
            {skills.map((s) => (
              <label key={s.key} className={`${box} ${ticked.includes(s.key) ? "border-[var(--ink)] bg-[var(--glass)]" : "border-[var(--rule)]"}`}>
                <input type="checkbox" checked={ticked.includes(s.key)} onChange={() => setTicked((t) => (t.includes(s.key) ? t.filter((k) => k !== s.key) : [...t, s.key]))} className="h-5 w-5 shrink-0 accent-[var(--teal)]" />
                <span className="[overflow-wrap:anywhere]">{s.label}</span>
              </label>
            ))}
          </div>
          <FieldError id={`${id}-skills-error`} text={errors.skills} />
        </fieldset>
      ) : null}
      {ticked.length > 1 ? (
        <div>
          <label htmlFor={`${id}-best`} className="text-sm font-medium">
            Best at <span className="font-normal">(optional, suggested first for this)</span>
          </label>
          <select id={`${id}-best`} value={ticked.includes(bestAt) ? bestAt : ""} onChange={(e) => setBestAt(e.target.value)} className={inputClass}>
            <option value="">No preference</option>
            {skills
              .filter((s) => ticked.includes(s.key))
              .map((s) => (
                <option key={s.key} value={s.key}>
                  {s.label}
                </option>
              ))}
          </select>
        </div>
      ) : null}
      <fieldset>
        <legend className="text-sm font-medium">Work days and hours</legend>
        <div className="mt-1 grid gap-2 sm:grid-cols-2">
          {([false, true] as const).map((v) => (
            <label key={String(v)} className={`${box} py-2 ${own === v ? "border-[var(--ink)] bg-[var(--glass)]" : "border-[var(--rule)]"}`}>
              <input type="radio" name={`${id}-own`} checked={own === v} onChange={() => setOwn(v)} className="h-5 w-5 shrink-0 accent-[var(--teal)]" />
              <span>
                {v ? "Different" : "Same as the business"}
                {v ? null : (
                  <span className="block text-sm">
                    {formatWorkingDays(hours.workingDays)}, {formatTime12(hours.opensAt)} to {formatTime12(hours.closesAt)}
                  </span>
                )}
              </span>
            </label>
          ))}
        </div>
        {own ? (
          <div className="mt-3 space-y-3">
            <div className="flex flex-wrap gap-2" role="group" aria-label="Work days">
              {DAY_SHORT.map((d, i) => (
                <button
                  key={d}
                  type="button"
                  aria-label={DAY_NAMES[i]}
                  aria-pressed={days.includes(i)}
                  onClick={() => {
                    setDays((x) => (x.includes(i) ? x.filter((y) => y !== i) : [...x, i]));
                    setErrors({});
                  }}
                  className={`min-h-11 min-w-12 rounded-md border px-2 font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--teal)] ${days.includes(i) ? "border-[var(--ink)] bg-[var(--ink)] text-white" : "border-[var(--rule)] bg-white"}`}
                >
                  {d}
                </button>
              ))}
            </div>
            <FieldError id={`${id}-workingDays-error`} text={errors.workingDays} />
            <div className="grid max-w-sm grid-cols-2 gap-3">
              <div>
                <label htmlFor={`${id}-from`} className="text-sm font-medium">
                  From
                </label>
                <input id={`${id}-from`} type="time" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} aria-describedby={err("hours")} className={inputClass} />
              </div>
              <div>
                <label htmlFor={`${id}-to`} className="text-sm font-medium">
                  To
                </label>
                <input id={`${id}-to`} type="time" value={endsAt} onChange={(e) => setEndsAt(e.target.value)} aria-describedby={err("hours")} className={inputClass} />
              </div>
            </div>
            <FieldError id={`${id}-hours-error`} text={errors.hours} />
          </div>
        ) : null}
      </fieldset>
      {errors.form ? (
        <p role="alert" className="font-medium text-[var(--danger)]">
          {errors.form}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={busy} className={primaryButton}>
          {busy ? "Saving..." : staff ? "Save changes" : "Add worker"}
        </button>
        <button type="button" onClick={onCancel} className={secondaryButton}>
          Cancel
        </button>
      </div>
    </form>
  );
}

function LeaveForm({ staff, today, onDone, onCancel }: { staff: StaffMember; today: string; onDone: () => void; onCancel: () => void }) {
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(today);
  const [reason, setReason] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);
  const eid = `${staff.id}-leave-error`;
  return (
    <form
      noValidate
      className="mt-4 space-y-3 border-t border-[var(--rule)] pt-4"
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy) return;
        setBusy(true);
        const found = await post({ action: "add_leave", id: staff.id, from, to, reason });
        setBusy(false);
        if (found) setErrors(found);
        else onDone();
      }}
    >
      <p className="font-medium">When is {staff.name} away?</p>
      <div className="grid gap-3 sm:grid-cols-3">
        <div>
          <label htmlFor={`${staff.id}-lf`} className="text-sm font-medium">
            First day
          </label>
          <input id={`${staff.id}-lf`} type="date" min={today} value={from} onChange={(e) => { setFrom(e.target.value); if (to < e.target.value) setTo(e.target.value); }} aria-describedby={errors.leave ? eid : undefined} className={inputClass} />
        </div>
        <div>
          <label htmlFor={`${staff.id}-lt`} className="text-sm font-medium">
            Last day
          </label>
          <input id={`${staff.id}-lt`} type="date" min={from || today} value={to} onChange={(e) => setTo(e.target.value)} aria-describedby={errors.leave ? eid : undefined} className={inputClass} />
        </div>
        <div>
          <label htmlFor={`${staff.id}-lr`} className="text-sm font-medium">
            Reason <span className="font-normal">(optional)</span>
          </label>
          <input id={`${staff.id}-lr`} maxLength={100} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Sick" className={inputClass} />
        </div>
      </div>
      <FieldError id={eid} text={errors.leave ?? errors.form} />
      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={busy} className={primaryButton}>
          {busy ? "Saving..." : "Save leave"}
        </button>
        <button type="button" onClick={onCancel} className={secondaryButton}>
          Cancel
        </button>
      </div>
    </form>
  );
}

function GapForm({ gap }: { gap: number }) {
  const router = useRouter();
  const [minutes, setMinutes] = useState(String(gap));
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  return (
    <form
      noValidate
      className="rounded-xl border border-[var(--rule)] bg-white p-5"
      onSubmit={async (e) => {
        e.preventDefault();
        const found = await post({ action: "gap", minutes: minutes.trim() });
        setError(found ? (found.minutes ?? found.form ?? "") : "");
        setSaved(!found);
        if (!found) router.refresh();
      }}
    >
      <label htmlFor="gap" className="font-medium">
        Minutes between two jobs
      </label>
      <p id="gap-hint" className="text-sm">
        Time to pack up and travel. A worker is not suggested for a job that starts sooner than this after their last one.
      </p>
      <div className="mt-2 flex gap-3">
        <input id="gap" inputMode="numeric" value={minutes} onChange={(e) => { setMinutes(e.target.value); setSaved(false); }} aria-invalid={error ? true : undefined} aria-describedby={error ? "gap-error" : "gap-hint"} className={`${inputClass} !mt-0 max-w-24 tabular-nums`} />
        <button type="submit" className={secondaryButton}>
          Save
        </button>
        <span role="status" className="self-center text-sm">
          {saved ? "Saved." : ""}
        </span>
      </div>
      <FieldError id="gap-error" text={error} />
    </form>
  );
}

export function StaffManager({ staff, skills, hours, gap, today, needsSkills }: { staff: StaffMember[]; skills: Skill[]; hours: Hours; gap: number; today: string; needsSkills: boolean }) {
  const router = useRouter();
  // "new", or "edit:<id>" / "leave:<id>"
  const [open, setOpen] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const active = staff.filter((s) => s.isActive);
  const removed = staff.filter((s) => !s.isActive);
  const done = () => {
    setOpen("");
    router.refresh();
  };
  async function act(body: Record<string, unknown>) {
    setBusy(true);
    const found = await post(body);
    setBusy(false);
    setError(found ? (Object.values(found)[0] ?? "") : "");
    if (!found) router.refresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Staff</h1>
          <p className="mt-1">Your workers. The system uses this to suggest who to send to each job.</p>
        </div>
        {open !== "new" && !needsSkills ? (
          <button type="button" onClick={() => setOpen("new")} className={primaryButton}>
            Add a worker
          </button>
        ) : null}
      </div>
      {needsSkills ? <p className="rounded-xl border border-dashed border-[var(--rule)] bg-white p-5">Add your services first. Then you can tick which ones each worker can do.</p> : null}
      {error ? (
        <p role="alert" className="font-medium text-[var(--danger)]">
          {error}
        </p>
      ) : null}
      {open === "new" ? (
        <section aria-labelledby="new-h" className="rounded-xl border border-[var(--ink)] bg-white p-5">
          <h2 id="new-h" className="mb-4 text-xl font-bold tracking-tight">
            New worker
          </h2>
          <StaffForm skills={skills} hours={hours} onDone={done} onCancel={() => setOpen("")} />
        </section>
      ) : null}

      {active.length ? (
        <ul className="space-y-3">
          {active.map((s) => {
            const can = skills.filter((k) => s.skills.includes(k.key));
            return (
              <li key={s.id} className="rounded-xl border border-[var(--rule)] bg-white p-5">
                {open === `edit:${s.id}` ? (
                  <StaffForm staff={s} skills={skills} hours={hours} onDone={done} onCancel={() => setOpen("")} />
                ) : (
                  <>
                    <h2 className="text-lg font-semibold [overflow-wrap:anywhere]">{s.name}</h2>
                    {skills.length ? <p className="[overflow-wrap:anywhere]">{can.map((k) => k.label + (s.bestAt === k.key ? " (best)" : "")).join(", ") || "Nothing ticked yet"}</p> : null}
                    <p className="text-sm">
                      {formatWorkingDays(s.workingDays ?? hours.workingDays)}, {formatTime12(s.startsAt ?? hours.opensAt)} to {formatTime12(s.endsAt ?? hours.closesAt)}
                    </p>
                    {s.leaves.length ? (
                      <ul className="mt-2 space-y-1 text-sm">
                        {s.leaves.map((l) => (
                          <li key={l.id} className="flex flex-wrap items-center justify-between gap-x-4 rounded-lg bg-[var(--glass)] px-3">
                            <span className="py-2 [overflow-wrap:anywhere]">
                              On leave: {formatDateLong(l.from)}
                              {l.to !== l.from ? ` to ${formatDateLong(l.to)}` : ""}
                              {l.reason ? ` (${l.reason})` : ""}
                            </span>
                            <button type="button" disabled={busy} onClick={() => act({ action: "remove_leave", leaveId: l.id })} className={link}>
                              Remove<span className="sr-only"> this leave</span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                    {open === `leave:${s.id}` ? (
                      <LeaveForm staff={s} today={today} onDone={done} onCancel={() => setOpen("")} />
                    ) : (
                      <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1">
                        <button type="button" onClick={() => setOpen(`leave:${s.id}`)} className={link}>
                          Add leave<span className="sr-only"> for {s.name}</span>
                        </button>
                        <button type="button" onClick={() => setOpen(`edit:${s.id}`)} className={link}>
                          Edit<span className="sr-only"> {s.name}</span>
                        </button>
                        <button type="button" disabled={busy} onClick={() => act({ action: "active", id: s.id, active: false })} className={`${link} text-[var(--danger)]`}>
                          Remove<span className="sr-only"> {s.name}</span>
                        </button>
                      </div>
                    )}
                  </>
                )}
              </li>
            );
          })}
        </ul>
      ) : open !== "new" && !needsSkills ? (
        <p className="rounded-xl border border-dashed border-[var(--rule)] bg-white p-5">No workers yet. Add yourself too if you go to the jobs.</p>
      ) : null}

      {removed.length ? (
        <details className="rounded-xl border border-[var(--rule)] bg-white px-5 py-2">
          <summary className={`${link} flex cursor-pointer items-center`}>Removed workers ({removed.length})</summary>
          <ul className="divide-y divide-[var(--rule)]">
            {removed.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-x-4">
                <span className="[overflow-wrap:anywhere]">{s.name}</span>
                <button type="button" disabled={busy} onClick={() => act({ action: "active", id: s.id, active: true })} className={link}>
                  Bring back<span className="sr-only"> {s.name}</span>
                </button>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
      {active.length ? <GapForm gap={gap} /> : null}
    </div>
  );
}