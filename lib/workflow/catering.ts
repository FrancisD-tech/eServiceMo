import type { Workflow } from "@/lib/workflow/types";

// Catering (Donbadon): supply, cook, decorate, serve.
// Staff stay until the event ends, so it can't be paused.
export const catering: Workflow = {
  canPause: false,
  steps: (b) => [
    { key: "supplies", label: "Supplies bought" },
    { key: "cooking", label: "Food cooked" },
    ...(b.wantsDecor ? [{ key: "decorating", label: "Venue decorated" }] : []),
    // false = the customer said no crew; null = booked before we asked
    ...(b.wantsCrew !== false ? [{ key: "serving", label: "Food served" }] : []),
  ],
  // add as many cooks as the business has
  skills: [
    { key: "supply", label: "Supply" },
    { key: "cook", label: "Cook" },
    { key: "decorate", label: "Decorate" },
    { key: "serve", label: "Serve" },
  ],
  crew: (b) => [
    { skill: "supply", label: b.wantsCrew === false && !b.wantsDecor ? "Supply and delivery" : "Supply" },
    { skill: "cook", label: "Cook" },
    ...(b.wantsDecor ? [{ skill: "decorate", label: "Decorate" }] : []),
    ...(b.wantsCrew !== false ? [{ skill: "serve", label: "Serve" }] : []),
  ],
  share: "last",
};