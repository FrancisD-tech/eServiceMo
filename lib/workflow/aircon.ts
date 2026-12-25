import type { Workflow } from "@/lib/workflow/types";

// Aircon and refrigerator (Zamboanga Hermosa). Long jobs continue another day.
export const aircon: Workflow = {
  canPause: true,
  steps: () => [
    { key: "checked", label: "Unit checked" },
    { key: "work", label: "Work done" },
    { key: "tested", label: "Tested" },
  ],
  // everyone is skilled, so whoever is available can go
  skills: [],
  crew: () => [{ skill: null, label: "Technician" }],
  share: "never",
};