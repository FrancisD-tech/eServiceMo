// What a job cost the business. Used by the owner's form and the server.

export type CostKey = "supplies" | "workerPay" | "transport" | "others";
export type Costs = Record<CostKey, number>;

export const COST_BOXES: { key: CostKey; label: string }[] = [
  { key: "supplies", label: "Supplies or materials" },
  { key: "workerPay", label: "Worker pay" },
  { key: "transport", label: "Transport" },
  { key: "others", label: "Others" },
];

const MAX_COST = 10_000_000;

// "8,000" -> 8000, empty -> null, anything else -> "bad"
export function readCost(text: string): number | null | "bad" {
  const clean = text.replace(/[,\s\u20B1]/g, "");
  if (!clean) return null;
  if (!/^\d{1,8}(\.\d{1,2})?$/.test(clean) || Number(clean) > MAX_COST) return "bad";
  return Number(clean);
}

// add money without tiny errors like 0.30000000000000004
export const addMoney = (list: number[]) => Math.round(list.reduce((t, n) => t + n, 0) * 100) / 100;