// Parts that load ratings by themselves. Server components.
import { Card } from "@/components/bookings/booking-parts";
import { HideComment } from "@/components/ratings/hide-comment";
import { MyRating } from "@/components/ratings/my-rating";
import { RatingPopup } from "@/components/ratings/rating-popup";
import { RatingLine, Stars } from "@/components/ratings/stars";
import { formatDate, type BookingStatus } from "@/lib/bookings/status";
import { loadAdminRatings, loadBookingRating, loadBookingToRate, loadBusinessRatings, type RatingComment } from "@/lib/ratings";

const FINISHED: BookingStatus[] = ["done", "balance_due", "balance_review", "completed"];

// Customer pages: asks for stars after a finished service. With bookingId it asks only about that one.
export async function RatingPrompt({ bookingId }: { bookingId?: string }) {
  const booking = await loadBookingToRate(bookingId);
  return booking ? <RatingPopup key={booking.id} booking={booking} /> : null;
}

// Customer: in the booking
export async function MyRatingCard({ bookingId, status }: { bookingId: string; status: BookingStatus }) {
  if (!FINISHED.includes(status)) return null;
  const rating = await loadBookingRating(bookingId);
  return (
    <Card title="Your rating">
      <MyRating bookingId={bookingId} rating={rating} />
    </Card>
  );
}

// Business: in the booking. Read only.
export async function CustomerRatingCard({ bookingId, status }: { bookingId: string; status: BookingStatus }) {
  if (!FINISHED.includes(status)) return null;
  const rating = await loadBookingRating(bookingId);
  if (!rating) return null;
  return (
    <Card title="Customer's rating">
      <Stars stars={rating.stars} />
      {rating.comment ? <p className="mt-2 whitespace-pre-line [overflow-wrap:anywhere]">{rating.comment}</p> : null}
      {rating.hidden ? <p className="mt-2 text-sm">The administrator hid the comment.</p> : null}
    </Card>
  );
}

export function RatingComments({ comments }: { comments: RatingComment[] }) {
  return (
    <ul className="divide-y divide-[var(--rule)]">
      {comments.map((c) => (
        <li key={c.id} className="py-4 first:pt-0 last:pb-0">
          <Stars stars={c.stars} />
          <p className="mt-1 whitespace-pre-line [overflow-wrap:anywhere]">{c.comment}</p>
          <p className="mt-1 text-sm">
            {c.name}, {formatDate(c.ratedAt)}
          </p>
        </li>
      ))}
    </ul>
  );
}

// Business dashboard
export async function OwnRatings({ establishmentId }: { establishmentId: string }) {
  const { summary, comments } = await loadBusinessRatings(establishmentId);
  return (
    <>
      {summary ? <RatingLine rating={summary} className="text-lg" /> : <p>No ratings yet. Customers can rate you after you mark a job as done.</p>}
      {comments.length ? (
        <div className="mt-4 max-h-96 overflow-y-auto border-t border-[var(--rule)] pt-4" tabIndex={0} role="region" aria-label="Comments">
          <RatingComments comments={comments} />
        </div>
      ) : null}
    </>
  );
}

// Admin: comments of one business, to hide the rude ones
export async function AdminRatingsCard({ establishmentId }: { establishmentId: string }) {
  const { items, error } = await loadAdminRatings(establishmentId);
  return (
    <Card title="Comments from customers">
      {error ? (
        <p role="alert" className="font-medium text-[var(--danger)]">
          The comments could not be loaded. Refresh to try again.
        </p>
      ) : items.length === 0 ? (
        <p>No comments yet.</p>
      ) : (
        <ul className="divide-y divide-[var(--rule)]">
          {items.map((c) => (
            <li key={c.id} className="py-4 first:pt-0 last:pb-0">
              <Stars stars={c.stars} />
              <p className="mt-1 whitespace-pre-line [overflow-wrap:anywhere]">{c.comment}</p>
              <p className="mt-1 text-sm">
                {c.name}, {formatDate(c.ratedAt)}
                {c.hidden ? (
                  <>
                    , <strong>hidden</strong>
                  </>
                ) : null}
              </p>
              <HideComment id={c.id} hidden={c.hidden} name={c.name} />
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}