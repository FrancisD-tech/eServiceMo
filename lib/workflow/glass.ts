import type { Workflow } from "@/lib/workflow/types";

// the job types of the booking form -> the skill they need
const SKILL: Record<string, string> = {
  "New installation": "install",
  "Replacement of broken glass": "replace",
  "Frame repair": "frame",
};

// Glass and aluminum (EMJ). Weather or missing materials can stop the job.
export const glass: Workflow = {
  canPause: true,
  steps: () => [
    { key: "materials", label: "Materials ready" },
    { key: "installed", label: "Installed" },
    { key: "checked", label: "Checked with the customer" },
  ],
  skills: [
    { key: "install", label: "New installation" },
    { key: "replace", label: "Broken glass" },
    { key: "frame", label: "Frame repair" },
    { key: "helper", label: "Helper" },
  ],
  // light jobs: 1 skilled worker. New installations count as bigger jobs: add a helper.
  crew: (b) => {
    const type = String(b.jobDetails.job_type ?? "");
    return [
      { skill: SKILL[type] ?? null, label: "Skilled worker" },
      ...(type === "New installation" ? [{ skill: "helper", label: "Helper", anyoneElse: true }] : []),
    ];
  },
  share: "never",
};