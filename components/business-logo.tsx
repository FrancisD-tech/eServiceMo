import { TradeIcon } from "@/components/customer/trade-icon";

export function BusinessLogo({ path, tradeSlug, className = "h-12 w-12 rounded-lg", iconClassName = "h-1/2 w-1/2" }: { path: string | null; tradeSlug: string | null; className?: string; iconClassName?: string }) {
  return (
    <span className={`relative flex shrink-0 items-center justify-center overflow-hidden bg-[var(--carbon)] text-[var(--ink)] ${className}`}>
      <TradeIcon slug={tradeSlug ?? ""} className={iconClassName} />
      {path ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={`${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/business-logos/${path}`} alt="" className="absolute inset-0 h-full w-full bg-white object-cover" />
      ) : null}
    </span>
  );
}