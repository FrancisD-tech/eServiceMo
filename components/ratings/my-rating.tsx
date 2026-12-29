"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { RatingForm } from "@/components/ratings/rating-form";
import { Stars } from "@/components/ratings/stars";
import { primaryButton, secondaryButton } from "@/components/ui";
import { formatDateTime } from "@/lib/bookings/status";
import type { BookingRating } from "@/lib/ratings";

// The customer's own rating inside a finished booking.
export function MyRating({ bookingId, rating }: { bookingId: string; rating: BookingRating | null }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);

  if (open) {
    return (
      <RatingForm
        bookingId={bookingId}
        stars={rating?.stars}
        comment={rating?.comment ?? ""}
        submitLabel={rating ? "Save changes" : "Send rating"}
        cancelLabel="Cancel"
        onCancel={() => setOpen(false)}
        onSaved={() => {
          setOpen(false);
          router.refresh();
        }}
      />
    );
  }
  if (!rating) {
    return (
      <>
        <p>Tell other customers how it went.</p>
        <button type="button" onClick={() => setOpen(true)} className={`${primaryButton} mt-3`}>
          Rate this service
        </button>
      </>
    );
  }
  return (
    <>
      <Stars stars={rating.stars} />
      {rating.comment ? <p className="mt-2 whitespace-pre-line [overflow-wrap:anywhere]">{rating.comment}</p> : null}
      {rating.hidden ? <p className="mt-2 text-sm font-medium">The administrator hid your comment. Your stars still count.</p> : null}
      {rating.canChange ? (
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
          <button type="button" onClick={() => setOpen(true)} className={secondaryButton}>
            Change rating
          </button>
          <span className="text-sm">Until {formatDateTime(rating.changeUntil)}</span>
        </div>
      ) : null}
    </>
  );
}