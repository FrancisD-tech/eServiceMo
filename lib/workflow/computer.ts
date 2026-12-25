import type { Workflow } from "@/lib/workflow/types";

// the job types of the booking form -> the skill they need
const SKILL: Record<string, string> = {
  "Installation (CCTV, network, etc.)": "install",
  Repair: "repair",
  Delivery: "delivery",
  "Software problem (remote fix if possible)": "software",
};

// Computer and CCTV (MBH). Long jobs continue the next working day.
export const computer: Workflow = {
  canPause: true,
  steps: () => [
    { key: "parts", label: "Parts and tools ready" },
    { key: "work", label: "Work done" },
    { key: "tested", label: "Tested" },
  ],
  skills: [
    { key: "install", label: "CCTV and network" },
    { key: "repair", label: "Repair" },
    { key: "software", label: "Software" },
    { key: "delivery", label: "Delivery" },
    { key: "helper", label: "Helper" },
  ],
  // always a pair: skilled + helper
  crew: (b) => [
    { skill: SKILL[String(b.jobDetails.job_type ?? "")] ?? null, label: "Skilled worker" },
    { skill: "helper", label: "Helper", anyoneElse: true },
  ],
  share: "never",
};