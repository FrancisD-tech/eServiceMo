import type { Workflow } from "@/lib/workflow/types";

// Can one worker do this and another booking at the same time?
// 0 = always: ingredients are bought long before
// 1 = only next to buying or more cooking: dishes are cooked together
// 2 = no: serving, delivering and decorating happen at the place
export type BusyLevel = 0 | 1 | 2;
export const busyLevel = (skill: string | null): BusyLevel => (skill === "supply" ? 0 : skill === "cook" ? 1 : 2);
// for all their parts in one job, the busiest one counts
export const busiest = (skills: (string | null)[]): BusyLevel => (skills.length ? (Math.max(...skills.map(busyLevel)) as BusyLevel) : 2);

// Catering (Donbadon): supply, cook, decorate, serve, deliver.
// Staff stay until the event ends, so it can't be paused.
export const catering: Workflow = {
  canPause: false,
  steps: (b) => [
    { key: "supplies", label: "Supplies bought", before: true },
    { key: "cooking", label: "Food cooked", before: true },
    ...(b.wantsDecor ? [{ key: "decorating", label: "Venue decorated", atPlace: true }] : []),
    // false = the customer said no crew; null = booked before we asked
    ...(b.wantsCrew !== false ? [{ key: "serving", label: "Food served", atPlace: true }] : []),
  ],
  // add as many cooks as the business has
  skills: [
    { key: "supply", label: "Supply" },
    { key: "cook", label: "Cook" },
    { key: "decorate", label: "Decorate" },
    { key: "serve", label: "Serve" },
    { key: "deliver", label: "Deliver" },
  ],
  crew: (b) => [
    { skill: "supply", label: "Supply" },
    { skill: "cook", label: "Cook" },
    ...(b.wantsDecor ? [{ skill: "decorate", label: "Decorate" }] : []),
    // the servers bring the food. With no servers, 1 or 2 people deliver it and help set it up
    ...(b.wantsCrew !== false
      ? [{ skill: "serve", label: "Serve" }]
      : [
          { skill: "deliver", label: "Deliver" },
          { skill: null, label: "Delivery helper", optional: true },
        ]),
  ],
  share: "last",
};