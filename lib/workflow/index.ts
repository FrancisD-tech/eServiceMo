import type { BookingDetail, CrewMember } from "@/lib/bookings/data";
import type { BookingStatus } from "@/lib/bookings/status";
import type { JobNeeds } from "@/lib/dss";
import type { Service } from "@/lib/business/format";
import { aircon } from "@/lib/workflow/aircon";
import { beauty } from "@/lib/workflow/beauty";
import { catering } from "@/lib/workflow/catering";
import { computer } from "@/lib/workflow/computer";
import { glass } from "@/lib/workflow/glass";
import type { JobStep, Skill, Workflow } from "@/lib/workflow/types";

// Each kind of business has its own file. To change one, edit only that file.
const WORKFLOWS: Record<string, Workflow> = {
  catering,
  "glass-aluminum": glass,
  "computer-cctv": computer,
  "air-conditioning": aircon,
  "beauty-wellness": beauty,
};

export function workflowOf(tradeSlug: string | null | undefined): Workflow {
  return (tradeSlug && WORKFLOWS[tradeSlug]) || { canPause: false, steps: () => [], skills: [], crew: () => [{ skill: null, label: "Worker" }], share: "never" };
}

// what the owner can tick for each worker; for beauty, the services they offer
export function skillsOf(tradeSlug: string | null | undefined, services: Service[]): Skill[] {
  if (tradeSlug === "beauty-wellness") return services.map((s) => ({ key: s.id, label: s.name }));
  return workflowOf(tradeSlug).skills;
}

// what the decision support needs to know about a booking
export function needsOf(b: BookingDetail): JobNeeds {
  const w = workflowOf(b.business?.tradeSlug);
  return { bookingId: b.id, minutes: b.quoteDurationMinutes ?? 60, pin: b.pin, guests: b.guests, spots: w.crew(b), share: w.share, noStaff: b.noCrew };
}

// one line per worker: "Ana Reyes" with "Cook, Serve"
export function byPerson(crew: CrewMember[]): { id: string; name: string; parts: string }[] {
  return [...new Set(crew.map((c) => c.staffId))].map((id) => {
    const mine = crew.filter((c) => c.staffId === id);
    return { id, name: mine[0].name, parts: mine.map((c) => c.label).join(", ") };
  });
}

// from Confirmed until the balance is paid
export const JOB_STATUSES: BookingStatus[] = ["ready_to_schedule", "scheduled", "on_the_way", "in_progress", "paused", "done", "balance_due", "balance_review"];
export const isJob = (s: BookingStatus) => JOB_STATUSES.includes(s) || s === "completed";
// true = too early to tick this step
export const isStepLocked = (step: JobStep, status: BookingStatus) => !!step.atPlace && ["ready_to_schedule", "scheduled", "on_the_way"].includes(status);
// catering booked with no crew and no decorator: the food is only delivered
export const isDelivery = (b: Pick<BookingDetail, "wantsCrew" | "wantsDecor">) => b.wantsCrew === false && !b.wantsDecor;