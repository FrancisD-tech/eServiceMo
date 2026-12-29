"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { RatingForm } from "@/components/ratings/rating-form";
import { primaryButton, sendJson } from "@/components/ui";
import type { BookingToRate } from "@/lib/ratings";

// Opens by itself when a service is finished. "Later" is saved, so it asks only once.
export function RatingPopup({ booking }: { booking: BookingToRate }) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    if (dialog.current && !dialog.current.open) dialog.current.showModal();
  }, []);

  function close() {
    dialog.current?.close();
    // if this fails, it just asks again next time
    if (sent) router.refresh();
    else void sendJson("POST", `/api/bookings/${booking.id}/rating`, { later: true });
  }

  return (
    <dialog
      ref={dialog}
      // the Escape key
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      aria-labelledby="rate-title"
      className="m-auto w-[min(28rem,calc(100vw-2rem))] max-w-none rounded-xl bg-white p-5 text-[var(--ink)] backdrop:bg-black/60 sm:p-6"
    >
      {sent ? (
        <div role="status">
          <h2 id="rate-title" className="text-xl font-bold tracking-tight">
            Thank you
          </h2>
          <p className="mt-2">Your rating was sent. You can change it in the booking for 7 days.</p>
          <button type="button" autoFocus onClick={close} className={`${primaryButton} mt-5`}>
            Close
          </button>
        </div>
      ) : (
        <>
          <h2 id="rate-title" className="text-xl font-bold tracking-tight [overflow-wrap:anywhere]">
            How was {booking.business}?
          </h2>
          <p className="mb-4 mt-1 [overflow-wrap:anywhere]">{booking.service}</p>
          <RatingForm bookingId={booking.id} submitLabel="Send rating" cancelLabel="Later" onCancel={close} onSaved={() => setSent(true)} />
        </>
      )}
    </dialog>
  );
}