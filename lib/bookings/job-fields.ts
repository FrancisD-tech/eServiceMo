// Extra questions each kind of business asks before it can quote, taken from
// the interviews with the partner businesses. Shared by server and browser code.

export type JobField =
  | { key: string; label: string; kind: "select"; options: string[]; required: boolean; hint?: string }
  | { key: string; label: string; kind: "text"; max: number; required: boolean; hint?: string; placeholder?: string }
  | { key: string; label: string; kind: "number"; min: number; max: number; required: boolean; hint?: string }
  | { key: string; label: string; kind: "yesno"; required: boolean; hint?: string };

export const JOB_FIELDS: Record<string, JobField[]> = {
  "glass-aluminum": [
    { key: "job_type", label: "What do you need?", kind: "select", required: true, options: ["New installation", "Replacement of broken glass", "Frame repair", "Other"] },
    { key: "size", label: "Approximate size", kind: "text", max: 60, required: false, placeholder: "e.g. 36 x 48 inches, 2 windows", hint: "Width x height. A rough guess is fine; the business measures it." },
  ],
  "computer-cctv": [
    { key: "job_type", label: "What do you need?", kind: "select", required: true, options: ["Installation (CCTV, network, etc.)", "Repair", "Delivery", "Software problem (remote fix if possible)"] },
    { key: "device", label: "Device and brand", kind: "text", max: 80, required: false, placeholder: "e.g. Acer laptop, 4 CCTV cameras" },
  ],
  catering: [
    { key: "guests", label: "Number of guests", kind: "number", min: 1, max: 2000, required: true },
    { key: "menu", label: "Menu", kind: "select", required: true, options: ["Ready-made package", "Custom menu (I'll describe it)"] },
    { key: "serving_staff", label: "Do you need staff to serve the food?", kind: "yesno", required: true },
    { key: "decoration", label: "Do you need the venue decorated?", kind: "yesno", required: true, hint: "If yes, the business may visit to measure the venue." },
    { key: "occasion", label: "Occasion", kind: "text", max: 60, required: false, placeholder: "e.g. Birthday, wedding, fiesta" },
  ],
  "air-conditioning": [
    { key: "job_type", label: "What do you need?", kind: "select", required: true, options: ["Installation", "Repair", "Cleaning / maintenance", "Check-up"] },
    { key: "appliance", label: "Appliance", kind: "select", required: true, options: ["Window-type aircon", "Split-type aircon", "Refrigerator", "Other"] },
    { key: "units", label: "Number of units", kind: "number", min: 1, max: 20, required: true },
  ],
  "beauty-wellness": [
    { key: "persons", label: "Number of persons", kind: "number", min: 1, max: 20, required: true },
  ],
};

export function jobFieldsFor(tradeSlug: string | null | undefined): JobField[] {
  return (tradeSlug && JOB_FIELDS[tradeSlug]) || [];
}

export type JobDetails = Record<string, string | number | boolean>;

// Checks the answers against the field list. Unknown keys are dropped.
export function validateJobDetails(
  tradeSlug: string | null | undefined,
  raw: unknown
): { ok: true; value: JobDetails } | { ok: false; errors: Record<string, string> } {
  const src = raw !== null && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const out: JobDetails = {};
  const errors: Record<string, string> = {};
  for (const f of jobFieldsFor(tradeSlug)) {
    const name = `job_${f.key}`;
    const v = src[f.key];
    const empty = v === undefined || v === null || (typeof v === "string" && v.trim() === "");
    if (empty) {
      if (f.required) errors[name] = f.kind === "yesno" ? "Choose yes or no." : `${f.label.replace(/\?$/, "")} is required.`;
      continue;
    }
    if (f.kind === "select") {
      if (typeof v !== "string" || !f.options.includes(v)) errors[name] = "Choose one of the options.";
      else out[f.key] = v;
    } else if (f.kind === "text") {
      const s = String(v).trim().replace(/\s+/g, " ");
      if (s.length > f.max) errors[name] = `Keep it to ${f.max} characters or fewer.`;
      else out[f.key] = s;
    } else if (f.kind === "number") {
      const n = typeof v === "number" ? v : Number(String(v).trim());
      if (!Number.isInteger(n) || n < f.min || n > f.max) errors[name] = `Enter a whole number from ${f.min} to ${f.max}.`;
      else out[f.key] = n;
    } else {
      if (v === true || v === "yes") out[f.key] = true;
      else if (v === false || v === "no") out[f.key] = false;
      else errors[name] = "Choose yes or no.";
    }
  }
  return Object.keys(errors).length ? { ok: false, errors } : { ok: true, value: out };
}

// For showing saved answers: [["Number of guests", "120"], ...]
export function describeJobDetails(tradeSlug: string | null | undefined, details: unknown): [string, string][] {
  const src = details !== null && typeof details === "object" ? (details as Record<string, unknown>) : {};
  const rows: [string, string][] = [];
  for (const f of jobFieldsFor(tradeSlug)) {
    const v = src[f.key];
    if (v === undefined || v === null || v === "") continue;
    rows.push([f.label.replace(/\?$/, ""), typeof v === "boolean" ? (v ? "Yes" : "No") : String(v)]);
  }
  return rows;
}