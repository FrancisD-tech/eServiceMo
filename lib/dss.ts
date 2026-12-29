// The decision support: who can go to a job, and who is the best choice.
// Plain rules, no guessing. Used by the server and the browser.
//
// 1. Remove workers who can't go: no longer on the staff, day off, outside
//    their hours, on leave, or on another job (travel time included).
//    Buying and cooking can be shared: one worker can do it for several bookings.
// 2. Rank the rest: nothing else at that time, then best skill, then fewer jobs that week, then nearer.
// 3. If a spot stays empty, look for the next time everyone needed is free.
// The equipment check is in lib/equipment.ts.
import { straightKm, timeSlots } from "@/lib/bookings/policies";
import { formatTime12 } from "@/lib/bookings/status";
import { enoughEquipment, equipmentProblem, type Equipment } from "@/lib/equipment";
import type { Pin } from "@/lib/geo";
import { busyLevel, type BusyLevel } from "@/lib/workflow/catering";
import type { Spot, Workflow } from "@/lib/workflow/types";

export type Leave = { id: string; from: string; to: string; reason: string | null };

export type StaffMember = {
  id: string;
  name: string;
  skills: string[];
  bestAt: string | null;
  // null = same as the business
  workingDays: number[] | null;
  startsAt: string | null;
  endsAt: string | null;
  isActive: boolean;
  leaves: Leave[];
};

// a job with a date, who is on it, and what they bring (equipment id -> how many)
// busy = how much each worker is tied to it (see busyLevel in lib/workflow/catering.ts)
export type CrewJob = { id: string; refNo: number; name: string; status: string; at: string; minutes: number; pin: Pin | null; staffIds: string[]; busy: Record<string, BusyLevel>; equipment: Record<string, number> };

export type StaffData = {
  staff: StaffMember[];
  jobs: CrewJob[];
  equipment: Equipment[];
  // when this was loaded
  now: string;
  // minutes between two jobs
  gap: number;
  businessPin: Pin | null;
  hours: { workingDays: number[]; opensAt: string; closesAt: string };
};

// the job we need a crew for
export type JobNeeds = { bookingId: string; minutes: number; pin: Pin | null; guests: number | null; spots: Spot[]; share: Workflow["share"]; noStaff: boolean };

export type Problem = { kind: "gone" | "leave" | "day" | "hours" | "busy"; text: string };

const MIN = 60_000;
const DAY = 24 * 60 * MIN;

// Manila is always UTC+8. "2027-01-02T09:00" for a moment in time.
export const manila = (ms: number) => new Date(ms + 8 * 60 * MIN).toISOString().slice(0, 16);
const toMs = (date: string, time: string) => new Date(`${date}T${time}:00+08:00`).getTime();
const weekday = (date: string) => new Date(`${date}T12:00:00Z`).getUTCDay();
const shortDate = (date: string) => new Intl.DateTimeFormat("en-PH", { month: "short", day: "numeric", timeZone: "UTC" }).format(new Date(`${date}T12:00:00Z`));

const ref = (refNo: number) => `ESM-${String(refNo).padStart(6, "0")}`;

// This worker's other jobs at the same time, with the minutes between two jobs.
function sameTimeJobs(s: StaffMember, atMs: number, need: Pick<JobNeeds, "bookingId" | "minutes">, d: StaffData): CrewJob[] {
  const endMs = atMs + need.minutes * MIN;
  return d.jobs.filter((j) => {
    if (j.id === need.bookingId || !j.staffIds.includes(s.id) || !["scheduled", "on_the_way", "in_progress"].includes(j.status)) return false;
    const start = new Date(j.at).getTime();
    return atMs < start + (j.minutes + d.gap) * MIN && start < endMs + d.gap * MIN;
  });
}

// buying never clashes; cooking clashes only with being at another place
const clash = (a: BusyLevel, b: BusyLevel) => a > 0 && b > 0 && a + b > 2;

// What stops this worker from going at that time. Another job is only checked
// when nothing else is in the way.
// level = what they do here: 0 buys, 1 cooks, 2 is at the place
export function problemsOf(s: StaffMember, atMs: number, need: Pick<JobNeeds, "bookingId" | "minutes">, d: StaffData, level: BusyLevel = 2): Problem[] {
  if (!s.isActive) return [{ kind: "gone", text: "No longer on your staff" }];
  const out: Problem[] = [];
  const [date, time] = manila(atMs).split("T");
  const endMs = atMs + need.minutes * MIN;
  const lastDate = manila(endMs - 1).slice(0, 10);

  const leave = s.leaves.find((l) => l.from <= lastDate && l.to >= date);
  if (leave) out.push({ kind: "leave", text: `On leave until ${shortDate(leave.to)}${leave.reason ? ` (${leave.reason})` : ""}` });

  if (!(s.workingDays ?? d.hours.workingDays).includes(weekday(date))) out.push({ kind: "day", text: "Day off" });
  else {
    const from = s.startsAt ?? d.hours.opensAt;
    const to = s.endsAt ?? d.hours.closesAt;
    if (time < from || time >= to) out.push({ kind: "hours", text: `Works ${formatTime12(from)} to ${formatTime12(to)}` });
  }

  const other = out.length ? undefined : sameTimeJobs(s, atMs, need, d).find((j) => clash(level, j.busy[s.id] ?? 2));
  if (other) {
    const [day, t] = manila(new Date(other.at).getTime()).split("T");
    out.push({ kind: "busy", text: `Has another job, ${ref(other.refNo)}, ${shortDate(day)} at ${formatTime12(t)}` });
  }
  return out;
}

export function canDo(s: StaffMember, skill: string | null): boolean {
  // a job without a set skill still needs more than a helper
  if (skill === null) return !(s.skills.length === 1 && s.skills[0] === "helper");
  return s.skills.includes(skill);
}

// Jobs in the same week, Monday to Sunday.
function jobsThatWeek(s: StaffMember, atMs: number, bookingId: string, d: StaffData): number {
  const date = manila(atMs).slice(0, 10);
  const monday = toMs(date, "00:00") - ((weekday(date) + 6) % 7) * DAY;
  return d.jobs.filter((j) => {
    const t = new Date(j.at).getTime();
    return j.id !== bookingId && j.staffIds.includes(s.id) && t >= monday && t < monday + 7 * DAY;
  }).length;
}

// Distance from their last job that day, or from the shop. null = no pin.
function travelKm(s: StaffMember, atMs: number, need: JobNeeds, d: StaffData): { km: number; from: "job" | "shop" } | null {
  if (!need.pin) return null;
  const date = manila(atMs).slice(0, 10);
  const last = d.jobs
    .filter((j) => j.id !== need.bookingId && j.pin && j.staffIds.includes(s.id) && new Date(j.at).getTime() < atMs && manila(new Date(j.at).getTime()).slice(0, 10) === date)
    .sort((a, b) => b.at.localeCompare(a.at))[0];
  if (last?.pin) return { km: straightKm(last.pin, need.pin), from: "job" };
  return d.businessPin ? { km: straightKm(d.businessPin, need.pin), from: "shop" } : null;
}

export type Candidate = {
  staff: StaffMember;
  problems: Problem[];
  jobsThatWeek: number;
  // also has another booking at that time, but can do both
  shared: boolean;
  // why, in plain words
  notes: string[];
  travel: { km: number; from: "job" | "shop" } | null;
};

// levelFor = what this worker would do here
export function candidates(atMs: number, need: JobNeeds, d: StaffData, levelFor: (s: StaffMember) => BusyLevel, onlyFree = false): Candidate[] {
  return d.staff
    .filter((s) => s.isActive)
    .map((staff) => ({ staff, problems: problemsOf(staff, atMs, need, d, levelFor(staff)) }))
    .filter((c) => !onlyFree || c.problems.length === 0)
    .map(({ staff, problems }) => {
      const n = jobsThatWeek(staff, atMs, need.bookingId, d);
      const travel = travelKm(staff, atMs, need, d);
      const also = problems.length ? [] : sameTimeJobs(staff, atMs, need, d);
      return {
        staff,
        problems,
        jobsThatWeek: n,
        shared: also.length > 0,
        travel,
        notes: [
          ...(also.length ? [`also on ${also.map((j) => ref(j.refNo)).join(", ")}`] : []),
          n === 0 ? "no other jobs that week" : n === 1 ? "1 other job that week" : `${n} other jobs that week`,
        ],
      };
    });
}

// someone with nothing else at that time, then best skill, then fewer jobs, then nearer
const rank = (skill: string | null) => (a: Candidate, b: Candidate) =>
  Number(a.shared) - Number(b.shared) ||
  Number(skill !== null && b.staff.bestAt === skill) - Number(skill !== null && a.staff.bestAt === skill) ||
  a.jobsThatWeek - b.jobsThatWeek ||
  (a.travel?.km ?? 0) - (b.travel?.km ?? 0) ||
  a.staff.name.localeCompare(b.staff.name);

export type Suggestion = { spot: Spot; pick: Candidate | null; why: string };

function whyText(c: Candidate, spot: Spot, extra?: string): string {
  const first = c.shared ? "Can do both" : spot.skill !== null && c.staff.bestAt === spot.skill ? "Best at this" : "Free at this time";
  return [first, ...c.notes, ...(extra ? [extra] : [])].join(", ");
}

// The crew the system suggests for that time.
export function suggestCrew(atMs: number, need: JobNeeds, d: StaffData): Suggestion[] {
  if (need.noStaff) return [];
  const freeFor = (spot: Spot) => candidates(atMs, need, d, () => busyLevel(spot.skill), true);
  const out: Suggestion[] = need.spots.map((spot) => ({
    spot,
    pick: null,
    why: d.staff.some((s) => s.isActive && canDo(s, spot.skill)) ? "Nobody is free for this" : "Nobody on your staff is ticked for this",
  }));

  if (need.share === "first") {
    // as few people as possible: the one who can do the most parts goes first,
    // but nobody gets more work than the job's hours
    for (const pool = candidates(atMs, need, d, () => 2, true); pool.length; ) {
      const options = pool.map((c) => {
        let left = need.minutes;
        const parts = out.filter((o) => {
          if (o.pick || !canDo(c.staff, o.spot.skill)) return false;
          const m = o.spot.minutes ?? 0;
          // the first part always fits, or it could never be assigned
          if (m > left && left !== need.minutes) return false;
          left -= m;
          return true;
        });
        return { c, parts, best: parts.filter((o) => o.spot.skill !== null && c.staff.bestAt === o.spot.skill).length };
      });
      options.sort((a, b) => b.parts.length - a.parts.length || b.best - a.best || rank(null)(a.c, b.c));
      const top = options[0];
      if (!top.parts.length) break;
      for (const o of top.parts) {
        o.pick = top.c;
        o.why = whyText(top.c, o.spot);
      }
      pool.splice(pool.indexOf(top.c), 1);
    }
    return out;
  }

  // one worker per spot. If a worker is taken but the other spot has someone
  // else, move them, so the only cook is never used up as a server.
  const listFor = need.spots.map((spot) => {
    const free = freeFor(spot);
    const able = free.filter((c) => canDo(c.staff, spot.skill)).sort(rank(spot.skill));
    return spot.anyoneElse ? [...able, ...free.filter((c) => !able.includes(c)).sort(rank(null))] : able;
  });
  const takenBy = new Map<string, number>(); // staff id -> spot number
  const place = (i: number, seen: Set<string>): boolean => {
    for (const c of listFor[i]) {
      if (seen.has(c.staff.id)) continue;
      seen.add(c.staff.id);
      const holder = takenBy.get(c.staff.id);
      if (holder === undefined || place(holder, seen)) {
        takenBy.set(c.staff.id, i);
        out[i].pick = c;
        return true;
      }
    }
    return false;
  };
  need.spots.forEach((_, i) => place(i, new Set()));

  out.forEach((o, i) => {
    if (o.pick) o.why = whyText(o.pick, o.spot, canDo(o.pick.staff, o.spot.skill) ? undefined : "no helper is free");
    else if (need.share === "last" && !o.spot.optional && listFor[i].length) {
      // nobody else is free: someone in the crew does both
      const c = listFor[i][0];
      o.pick = c;
      o.why = whyText(c, o.spot, "also has another part");
    }
  });
  // an extra helper nobody is free for is left out
  return out.filter((o) => o.pick || !o.spot.optional);
}

export type Option = { staff: StaffMember; ok: boolean; text: string };

// Everyone for one spot, best first, with the reason next to each name.
export function optionsFor(spot: Spot, atMs: number, need: JobNeeds, d: StaffData): Option[] {
  return candidates(atMs, need, d, () => busyLevel(spot.skill))
    .map((c) => {
      const able = canDo(c.staff, spot.skill);
      const ok = c.problems.length === 0 && able;
      return { c, ok, text: ok ? c.notes.join(", ") : [...(able ? [] : ["Not ticked for this"]), ...c.problems.map((p) => p.text)].join(". ") };
    })
    .sort((a, b) => Number(b.ok) - Number(a.ok) || rank(spot.skill)(a.c, b.c))
    .map(({ c, ok, text }) => ({ staff: c.staff, ok, text }));
}

// The next time every spot can be filled and the equipment is free, within 30 days. Follows the business hours.
export function nextFreeTime(afterMs: number, need: JobNeeds, d: StaffData): number | null {
  // someone must have each skill, or no date will help
  const active = d.staff.filter((s) => s.isActive);
  if (!need.noStaff && (!need.spots.length || need.spots.some((sp) => !sp.anyoneElse && !active.some((s) => canDo(s, sp.skill))))) return null;
  // only jobs that can still be in the way
  const data = { ...d, jobs: d.jobs.filter((j) => new Date(j.at).getTime() + (j.minutes + d.gap) * MIN > afterMs && ["scheduled", "on_the_way", "in_progress"].includes(j.status)) };
  const slots = timeSlots(d.hours.opensAt, d.hours.closesAt);
  const firstDay = toMs(manila(afterMs).slice(0, 10), "00:00");
  for (let day = 0; day <= 30; day++) {
    const date = manila(firstDay + day * DAY).slice(0, 10);
    if (!d.hours.workingDays.includes(weekday(date))) continue;
    for (const slot of slots) {
      const t = toMs(date, slot);
      if (t > afterMs && enoughEquipment(t, need, data) && suggestCrew(t, need, data).every((s) => s.pick)) return t;
    }
  }
  return null;
}

// For the Jobs and Staff pages: what is wrong with a job's saved crew.
// Day off and hours are left out: the owner may have asked them to come in.
export function crewProblems(job: CrewJob, d: StaffData): string[] {
  const at = new Date(job.at).getTime();
  const need = { bookingId: job.id, minutes: job.minutes };
  const crew = job.staffIds.flatMap((id) => {
    const s = d.staff.find((x) => x.id === id);
    if (!s) return [];
    return problemsOf(s, at, need, d, job.busy[id])
      .filter((p) => p.kind === "leave" || p.kind === "gone" || p.kind === "busy")
      .map((p) => `${s.name}: ${p.text}`);
  });
  const equipment = d.equipment.flatMap((e) => (job.equipment[e.id] ? (equipmentProblem(e, job.equipment[e.id], at, need, d) ?? []) : []));
  return [...crew, ...equipment];
}