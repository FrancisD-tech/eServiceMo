"use client";

import { useId, useState } from "react";
import { Star } from "@/components/ratings/stars";
import { FieldError, inputClass, primaryButton, secondaryButton, sendJson } from "@/components/ui";

const WORDS = ["", "Poor", "Fair", "Good", "Very good", "Excellent"];

// 1 to 5 stars and an optional comment. Used in the pop-up and in the booking.
export function RatingForm({
  bookingId,
  stars: savedStars = 0,
  comment: savedComment = "",
  submitLabel,
  cancelLabel,
  onCancel,
  onSaved,
}: {
  bookingId: string;
  stars?: number;
  comment?: string;
  submitLabel: string;
  cancelLabel: string;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const id = useId();
  const [stars, setStars] = useState(savedStars);
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState(savedComment);
  const [starsError, setStarsError] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const shown = hover || stars;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (!stars) return setStarsError("Choose 1 to 5 stars.");
    setBusy(true);
    setError("");
    const { json } = await sendJson("POST", `/api/bookings/${bookingId}/rating`, { stars, comment });
    setBusy(false);
    if (json?.ok) return onSaved();
    setError(json?.error?.message ?? "Could not save. Please try again.");
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <fieldset aria-describedby={starsError ? `${id}-se` : undefined}>
        <legend className="text-sm font-medium">Your stars</legend>
        <div className="mt-1 flex flex-wrap items-center gap-x-3">
          <div className="-ml-1.5 flex" onMouseLeave={() => setHover(0)}>
            {[1, 2, 3, 4, 5].map((n) => (
              <label key={n} onMouseEnter={() => setHover(n)} className="flex h-12 w-12 cursor-pointer items-center justify-center rounded-md has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[var(--teal)]">
                <input
                  type="radio"
                  name={`${id}-stars`}
                  value={n}
                  checked={stars === n}
                  onChange={() => {
                    setStars(n);
                    setStarsError("");
                  }}
                  className="sr-only"
                />
                <Star on={n <= shown} className="h-9 w-9" />
                <span className="sr-only">
                  {n} {n === 1 ? "star" : "stars"}, {WORDS[n]}
                </span>
              </label>
            ))}
          </div>
          <span aria-hidden="true" className="font-medium">
            {WORDS[shown]}
          </span>
        </div>
        <FieldError id={`${id}-se`} text={starsError} />
      </fieldset>
      <div>
        <label htmlFor={`${id}-c`} className="text-sm font-medium">
          Comment (optional)
        </label>
        <textarea id={`${id}-c`} rows={3} maxLength={500} value={comment} onChange={(e) => setComment(e.target.value)} aria-describedby={`${id}-h`} className={inputClass} />
        <p id={`${id}-h`} className="mt-1 text-sm">
          Customers can see your comment with your first name.
        </p>
      </div>
      {error ? (
        <p role="alert" className="font-medium text-[var(--danger)]">
          {error}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={busy} className={primaryButton}>
          {busy ? "Saving..." : submitLabel}
        </button>
        <button type="button" disabled={busy} onClick={onCancel} className={secondaryButton}>
          {cancelLabel}
        </button>
      </div>
    </form>
  );
}