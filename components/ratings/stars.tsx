import type { RatingSummary } from "@/lib/ratings";

export const STAR_PATH = "M12 2.8l2.8 5.8 6.4.9-4.6 4.4 1.1 6.3L12 17.2l-5.7 3 1.1-6.3L2.8 9.5l6.4-.9z";

export function Star({ on, className = "h-5 w-5" }: { on: boolean; className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className={`shrink-0 ${className}`} fill={on ? "var(--carbon)" : "none"} stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round">
      <path d={STAR_PATH} />
    </svg>
  );
}

export function Stars({ stars }: { stars: number }) {
  return (
    <span role="img" aria-label={`${stars} out of 5 stars`} className="inline-flex gap-0.5">
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} on={n <= stars} />
      ))}
    </span>
  );
}

// "4.7 (12 ratings)", or "New" when nobody rated yet
export function RatingLine({ rating, className = "" }: { rating: RatingSummary | null; className?: string }) {
  if (!rating) return <span className={className}>New, no ratings yet</span>;
  return (
    <span className={`inline-flex items-center gap-1.5 ${className}`}>
      <Star on className="h-4 w-4" />
      <span>
        <span className="font-semibold tabular-nums">{rating.average.toFixed(1)}</span>
        <span className="sr-only"> out of 5</span> ({rating.total} {rating.total === 1 ? "rating" : "ratings"})
      </span>
    </span>
  );
}