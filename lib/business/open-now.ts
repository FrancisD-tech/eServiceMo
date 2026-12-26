import { DAY_SHORT, type Policies } from "@/lib/bookings/policies";
import { formatTime12 } from "@/lib/bookings/status";

// "Open now, until 5:00 PM" or when they open next. Manila time (UTC+8).
export function openStatus(p: Pick<Policies, "workingDays" | "opensAt" | "closesAt">, now: Date): { open: boolean; text: string } {
  const local = new Date(now.getTime() + 8 * 3_600_000);
  const today = local.getUTCDay();
  const time = local.toISOString().slice(11, 16);
  const works = p.workingDays.includes(today);
  if (works && time >= p.opensAt && time < p.closesAt) return { open: true, text: `Open now, until ${formatTime12(p.closesAt)}` };
  if (works && time < p.opensAt) return { open: false, text: `Closed now, opens today at ${formatTime12(p.opensAt)}` };
  for (let i = 1; i <= 7; i++) {
    const day = (today + i) % 7;
    if (p.workingDays.includes(day)) return { open: false, text: `Closed now, opens ${i === 1 ? "tomorrow" : DAY_SHORT[day]} at ${formatTime12(p.opensAt)}` };
  }
  return { open: false, text: "Closed now" };
}