import type { BookingDetail } from "@/lib/bookings/data";

// before = should be finished before the crew leaves; the owner gets a warning if not
export type JobStep = { key: string; label: string; atPlace?: boolean; before?: boolean };

// Something a worker can do. The key is saved with the staff, so don't rename keys.
export type Skill = { key: string; label: string };

// One place to fill in the crew.
export type Spot = {
  // null = any worker can do it
  skill: string | null;
  label: string;
  // how long this part takes, when one worker can do several parts (beauty)
  minutes?: number;
  // nobody with the skill is free: take anyone else (helpers)
  anyoneElse?: boolean;
    // good to have: suggested when someone is free, never missing
  optional?: boolean;
};

export type Workflow = {
  // jobs that can stop and continue on another day
  canPause: boolean;
  steps: (b: BookingDetail) => JobStep[];
  // what the owner can tick for each worker
  skills: Skill[];
  // who the job needs
  crew: (b: BookingDetail) => Spot[];
  // can one worker fill two spots?
  // "first" = yes, send as few people as possible; "last" = only when nobody else is free
  share: "first" | "last" | "never";
};