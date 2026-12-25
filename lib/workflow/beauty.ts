import type { BookingDetail } from "@/lib/bookings/data";
import type { Workflow } from "@/lib/workflow/types";

// every person's booked services in one list
const itemsOf = (b: BookingDetail) =>
  b.persons.flatMap((p) =>
    p.items.map((i, n) => ({
      ...i,
      key: `p${p.position}-${n + 1}`,
      label: b.persons.length > 1 ? `${p.label?.trim() || `Person ${p.position}`}: ${i.serviceName}` : i.serviceName,
    }))
  );

// Beauty (Chines Quine): one item for each person's booked service.
// Staff continue until everyone is done.
export const beauty: Workflow = {
  canPause: false,
  steps: (b) => itemsOf(b).map((i) => ({ key: i.key, label: i.label })),
  // the skills are the services the owner added (see skillsOf in index.ts)
  skills: [],
  // one skilled worker per service; a worker may do several when the time allows
  crew: (b) => itemsOf(b).map((i) => ({ skill: i.serviceId, label: i.label, minutes: i.maxMinutes })),
  share: "first",
};