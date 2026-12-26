// The equipment part of the decision support: what a job needs, and if enough
// is free at that time. It only warns, the owner decides.
import type { JobNeeds, StaffData } from "@/lib/dss";

export type Equipment = {
  id: string;
  name: string;
  quantity: number;
  // broken or lost
  unusable: number;
  // which work needs it; empty = every job
  skills: string[];
  perJob: number;
  // 1 for every N guests (catering); null = perJob for every job
  perGuests: number | null;
  isActive: boolean;
};

const MIN = 60_000;

export function neededFor(item: Equipment, need: JobNeeds): number {
  if (item.skills.length && !need.spots.some((s) => s.skill !== null && item.skills.includes(s.skill))) return 0;
  return item.perGuests && need.guests ? Math.ceil(need.guests / item.perGuests) : item.perJob;
}

// How many are left for this job. Other jobs keep theirs until they are done,
// or until their planned time ends if they have not started.
export function freeAt(item: Equipment, atMs: number, need: Pick<JobNeeds, "bookingId" | "minutes">, d: StaffData): number {
  const now = new Date(d.now).getTime();
  const until = atMs + (need.minutes + d.gap) * MIN;
  const others = d.jobs
    .filter((j) => j.id !== need.bookingId && j.equipment[item.id] && ["scheduled", "on_the_way", "in_progress"].includes(j.status))
    .map((j) => {
      const from = new Date(j.at).getTime();
      const planned = from + j.minutes * MIN;
      return { from, to: (j.status === "scheduled" ? planned : Math.max(planned, now)) + d.gap * MIN, used: j.equipment[item.id] };
    })
    .filter((j) => atMs < j.to && j.from < until);
  // the busiest moment while this job is running
  const moments = [atMs, ...others.map((j) => j.from).filter((t) => t > atMs)];
  const used = Math.max(...moments.map((t) => others.filter((j) => j.from <= t && t < j.to).reduce((sum, j) => sum + j.used, 0)));
  return Math.max(0, item.quantity - item.unusable - used);
}

// null = fine, or what is wrong in plain words
export function equipmentProblem(item: Equipment, quantity: number, atMs: number, need: Pick<JobNeeds, "bookingId" | "minutes">, d: StaffData): string | null {
  if (!item.isActive) return `${item.name}: no longer on your list`;
  const free = freeAt(item, atMs, need, d);
  return quantity > free ? `${item.name}: needs ${quantity}, ${free === 0 ? "none" : `only ${free}`} free` : null;
}

export type EquipmentNeed = { item: Equipment; quantity: number; problem: string | null };

// What the system suggests to bring to this job.
export function suggestEquipment(atMs: number, need: JobNeeds, d: StaffData): EquipmentNeed[] {
  return d.equipment
    .filter((item) => item.isActive)
    .map((item) => ({ item, quantity: neededFor(item, need) }))
    .filter((e) => e.quantity > 0)
    .map((e) => ({ ...e, problem: equipmentProblem(e.item, e.quantity, atMs, need, d) }));
}

// For the next free time. Items they never have enough of are skipped, because
// no other date would help.
export function enoughEquipment(atMs: number, need: JobNeeds, d: StaffData): boolean {
  return suggestEquipment(atMs, need, d).every((e) => !e.problem || e.quantity > e.item.quantity - e.item.unusable);
}