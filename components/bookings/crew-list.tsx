// Who is coming. Shown to the customer once the business has chosen the crew.
import { Card } from "@/components/bookings/booking-parts";
import type { BookingDetail } from "@/lib/bookings/data";
import { byPerson, isJob } from "@/lib/workflow";

export function CrewCard({ b }: { b: BookingDetail }) {
  if (!b.crew.length || !isJob(b.status)) return null;
  return (
    <Card title="Your crew">
      <ul className="space-y-2">
        {byPerson(b.crew).map((p) => (
          <li key={p.id} className="[overflow-wrap:anywhere]">
            <span className="font-medium">{p.name}</span>
            <span className="block text-sm">{p.parts}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}