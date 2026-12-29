"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { inputClass, primaryButton, secondaryButton, sendJson } from "@/components/ui";
import type { CrewMember } from "@/lib/bookings/data";
import { formatDateTime } from "@/lib/bookings/status";
import { candidates, manila, nextFreeTime, optionsFor, problemsOf, suggestCrew, type JobNeeds, type StaffData } from "@/lib/dss";
import { equipmentProblem, freeAt, suggestEquipment } from "@/lib/equipment";
import { byPerson } from "@/lib/workflow";
import { busiest, busyLevel, type BusyLevel } from "@/lib/workflow/catering";
import type { Skill, Spot } from "@/lib/workflow/types";

const link = "font-medium underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--teal)]";

// "No staff for this job", or back to choosing. Saved right away.
function StaffSwitch({ bookingId, on }: { bookingId: string; on: boolean }) {
  const router = useRouter();
  const [sending, setSending] = useState(false);
  const [refreshing, startRefresh] = useTransition();
  const [error, setError] = useState("");
  const busy = sending || refreshing;
  async function save() {
    setSending(true);
    setError("");
    const { json } = await sendJson("POST", `/api/business/bookings/${bookingId}/crew`, { noStaff: on });
    setSending(false);
    if (json?.ok) return startRefresh(() => router.refresh());
    setError(json?.error?.message ?? "Could not save. Please try again.");
  }
  return (
    <div>
      <button type="button" disabled={busy} onClick={save} className={secondaryButton}>
        {busy ? "Saving..." : on ? "No staff for this job" : "Choose staff"}
      </button>
      {error ? (
        <p role="alert" className="mt-1 text-sm font-medium text-[var(--danger)]">
          {error}
        </p>
      ) : null}
    </div>
  );
}

// Inside the date form: can we send people at this time?
export function CrewPreview({ need, data, atMs, nowMs, onUse }: { need: JobNeeds; data: StaffData; atMs: number; nowMs: number; onUse: (date: string, time: string) => void }) {
  const hasStaff = data.staff.some((s) => s.isActive);
  const ready = Number.isFinite(atMs) && atMs > nowMs && hasStaff;
  const crew = useMemo(() => (ready ? suggestCrew(atMs, need, data) : []), [ready, atMs, need, data]);
  const equipment = useMemo(() => (ready ? suggestEquipment(atMs, need, data).filter((e) => e.problem) : []), [ready, atMs, need, data]);
  const bad = crew.some((c) => !c.pick) || equipment.length > 0;
  const next = useMemo(() => (bad ? nextFreeTime(atMs, need, data) : null), [bad, atMs, need, data]);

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
    <div role="status" className={`rounded-lg p-3 text-sm ${bad ? "border border-[var(--ink)] bg-[var(--carbon)]" : "bg-[var(--glass)]"}`}>
      <p className="font-medium">{crew.some((c) => !c.pick) ? "Not enough staff at this time" : bad ? "Not enough equipment at this time" : need.noStaff ? "No staff for this job" : "Your staff can do this"}</p>
      {need.noStaff ? <p>You can continue without choosing anyone.</p> : null}
      <ul>
        {crew.map((c) => (
          <li key={c.spot.label} className="[overflow-wrap:anywhere]">
            {c.spot.label}: {c.pick ? c.pick.staff.name : c.why.toLowerCase()}
          </li>
        ))}
        {equipment.map((e) => (
          <li key={e.item.id} className="[overflow-wrap:anywhere]">
            {e.problem}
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
      <div className="mt-2">
        <StaffSwitch bookingId={need.bookingId} on={!need.noStaff} />
      </div>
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
  const [sending, setSending] = useState(false);
  const [refreshing, startRefresh] = useTransition();
  const busy = sending || refreshing;
  const [error, setError] = useState("");
  // the server found a problem this page did not know about yet
  const [mustConfirm, setMustConfirm] = useState(false);
  const [addPart, setAddPart] = useState(skills[0]?.label ?? EXTRA.label);

  // equipment: what was saved, or what the system suggests
  const savedEquipment = data.jobs.find((j) => j.id === need.bookingId)?.equipment ?? {};
  const wanted = useMemo(() => suggestEquipment(atMs, need, data), [atMs, need, data]);
  const [items, setItems] = useState<{ id: string; quantity: string }[]>(() =>
    Object.keys(savedEquipment).length ? Object.entries(savedEquipment).map(([id, n]) => ({ id, quantity: String(n) })) : wanted.map((w) => ({ id: w.item.id, quantity: String(w.quantity) }))
  );
  const usable = data.equipment.filter((e) => e.isActive);
  const notAdded = usable.filter((e) => !items.some((x) => x.id === e.id));
  const [addItem, setAddItem] = useState("");
  // with no staff, only the equipment is left to choose
  const [editing, setEditing] = useState(need.noStaff ? wanted.length > 0 && !Object.keys(savedEquipment).length : saved.length === 0);

  const short = suggestion.some((s) => !s.pick) || wanted.some((w) => w.problem);
  const next = useMemo(() => (short ? nextFreeTime(Math.max(atMs, new Date(now).getTime()), need, data) : null), [short, atMs, now, need, data]);
    const everyone = useMemo(() => candidates(atMs, need, data, (s) => Math.min(2, ...s.skills.map(busyLevel)) as BusyLevel), [atMs, need, data]);

  if (!data.staff.some((s) => s.isActive) && !usable.length) {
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
    return s ? problemsOf(s, atMs, need, data, busiest(rows.filter((r) => r.staffId === id).map((r) => r.skill))) : [];
  };
  const itemTrouble = (id: string, quantity: number) => {
    const item = data.equipment.find((e) => e.id === id);
    return item ? equipmentProblem(item, quantity, atMs, need, data) : null;
  };
  const crewTrouble = rows.some((r) => r.staffId && troubles(r.staffId).length);
  const hasTrouble = crewTrouble || (editing ? items.some((x) => itemTrouble(x.id, Number(x.quantity) || 0)) : Object.entries(savedEquipment).some(([id, n]) => itemTrouble(id, n)));

  async function save(list: Row[], anyway: boolean) {
    setSending(true);
    setError("");
    const crew = list.filter((r) => r.staffId).map((r) => ({ staffId: r.staffId, label: r.label }));
    // replacing one worker keeps the saved equipment as it is
    const bring = editing ? items : Object.entries(savedEquipment).map(([id, n]) => ({ id, quantity: String(n) }));
    // 0 or empty = not needed; removed equipment is dropped
    const equipment = bring.filter((x) => x.quantity.trim() && Number(x.quantity) !== 0 && usable.some((e) => e.id === x.id)).map((x) => ({ id: x.id, quantity: Number(x.quantity) }));
    const { json } = await sendJson("POST", `/api/business/bookings/${need.bookingId}/crew`, { crew, equipment, anyway });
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
      The next time {usable.length ? "everything needed" : "everyone needed"} is free: <strong>{formatDateTime(new Date(next).toISOString())}</strong>. You can offer it to the customer with &quot;Move the date&quot;.
    </p>
  ) : null;

  const title = usable.length ? "Crew and equipment" : "Crew";
  const noStaff = need.noStaff ? (
    <div className="space-y-2">
      <p>No staff for this job. You can continue without choosing anyone.</p>
      <StaffSwitch bookingId={need.bookingId} on={false} />
    </div>
  ) : null;

  // ---------- saved crew ----------
  if (!editing) {
    const missing = need.noStaff ? [] : need.spots.filter((s) => !s.optional && !saved.some((c) => c.label === s.label));
    return (
      <section aria-label="Crew" className={`rounded-xl border bg-white p-5 ${hasTrouble ? "border-[var(--danger)]" : "border-[var(--rule)]"}`}>
        <h2 className="text-lg font-bold tracking-tight">{title}</h2>
        <div className="mt-3 space-y-3">
          {alert}
          {noStaff}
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
          {Object.keys(savedEquipment).length ? (
            <ul className="space-y-1 border-t border-[var(--rule)] pt-3">
              {Object.entries(savedEquipment).map(([id, n]) => {
                const item = data.equipment.find((e) => e.id === id);
                const trouble = itemTrouble(id, n);
                return item ? (
                  <li key={id} className="[overflow-wrap:anywhere]">
                    <span className="flex justify-between gap-4">
                      <span className="min-w-0">{item.name}</span>
                      <span className="font-medium tabular-nums">{n}</span>
                    </span>
                    {trouble ? <span className="block text-sm font-medium text-[var(--danger)]">{trouble}</span> : null}
                  </li>
                ) : null;
              })}
            </ul>
          ) : wanted.length ? (
            <p className="text-sm font-medium">No equipment chosen yet.</p>
          ) : null}
          {hasTrouble ? freeAgain : null}
          {need.noStaff && !usable.length ? null : (
            <button
              type="button"
              onClick={() => {
                // empty rows for the parts nobody was chosen for
                setRows((x) => [...x, ...missing.map((m) => ({ ...m, staffId: "" }))]);
                setEditing(true);
              }}
              className={secondaryButton}
            >
              {need.noStaff ? "Change the equipment" : usable.length ? "Change crew or equipment" : "Change the crew"}
            </button>
          )}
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
      <h2 className="text-lg font-bold tracking-tight">{need.noStaff ? "Choose the equipment" : usable.length ? "Choose the crew and equipment" : "Choose the crew"}</h2>
      {need.noStaff ? null : <p className="mt-1 text-sm">The system picked who is free and fits best. You can change anyone.</p>}
      <div className="mt-4 space-y-4">
        {noStaff}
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

        {need.noStaff ? null : (
          <>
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
          </>
        )}

        {usable.length ? (
          <fieldset className="border-t border-[var(--rule)] pt-4">
            <legend className="sr-only">Equipment to bring</legend>
            <p aria-hidden="true" className="font-semibold">
              Equipment to bring
            </p>
            <ul className="mt-2 space-y-3">
              {items.map((x) => {
                const item = data.equipment.find((e) => e.id === x.id);
                if (!item) return null;
                const trouble = itemTrouble(x.id, Number(x.quantity) || 0);
                return (
                  <li key={x.id} className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <label htmlFor={`eq-${x.id}`} className="font-medium [overflow-wrap:anywhere]">
                        {item.name}
                      </label>
                      <p id={`eq-${x.id}-why`} className={`text-sm ${trouble ? "font-medium text-[var(--danger)]" : ""}`}>
                        {trouble ?? `${freeAt(item, atMs, need, data)} free at this time`}
                      </p>
                    </div>
                    <input id={`eq-${x.id}`} inputMode="numeric" maxLength={5} value={x.quantity} onChange={(e) => { setMustConfirm(false); setError(""); setItems((list) => list.map((y) => (y.id === x.id ? { ...y, quantity: e.target.value } : y))); }} aria-describedby={`eq-${x.id}-why`} className={`${inputClass} !mt-0 !w-20 shrink-0 text-right tabular-nums`} />
                  </li>
                );
              })}
            </ul>
            <p className="mt-2 text-sm">{items.length ? "Put 0 if this job doesn't need it." : "This job needs nothing from your list."}</p>
            {notAdded.length ? (
              <div className="mt-3 flex flex-wrap items-end gap-3">
                <div className="min-w-40 flex-1">
                  <label htmlFor="eq-add" className="text-sm font-medium">
                    Bring something else?
                  </label>
                  <select id="eq-add" value={addItem} onChange={(e) => setAddItem(e.target.value)} className={inputClass}>
                    <option value="">Choose equipment</option>
                    {notAdded.map((e) => (
                      <option key={e.id} value={e.id}>
                        {e.name}
                      </option>
                    ))}
                  </select>
                </div>
                <button type="button" disabled={!addItem} onClick={() => { setItems((list) => [...list, { id: addItem, quantity: "1" }]); setAddItem(""); }} className={secondaryButton}>
                  Add<span className="sr-only"> equipment</span>
                </button>
              </div>
            ) : null}
          </fieldset>
        ) : null}

        {short ? freeAgain : null}
        {alert}
        <div className="flex flex-wrap gap-3">
          <button type="button" disabled={busy || (!rows.some((r) => r.staffId) && !items.some((x) => Number(x.quantity) > 0))} onClick={() => save(rows, hasTrouble || mustConfirm)} className={primaryButton}>
            {busy ? "Saving..." : hasTrouble || mustConfirm ? "Save anyway" : need.noStaff ? "Save the equipment" : usable.length ? "Save crew and equipment" : "Save this crew"}
          </button>
          {saved.length ? (
            <button type="button" disabled={busy} onClick={() => { setRows(suggested()); setItems(wanted.map((w) => ({ id: w.item.id, quantity: String(w.quantity) }))); setMustConfirm(false); setError(""); }} className={secondaryButton}>
              Use the suggestion
            </button>
          ) : null}
        </div>
        {need.noStaff ? null : (
          <div className="border-t border-[var(--rule)] pt-4">
            <StaffSwitch bookingId={need.bookingId} on />
          </div>
        )}
      </div>
    </section>
  );
}