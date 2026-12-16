// Simple line icons for the five trades (drawn for eServiceMo).
export function TradeIcon({ slug, className = "h-5 w-5" }: { slug: string; className?: string }) {
  const common = {
    className,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };
  switch (slug) {
    case "glass-aluminum":
      return (
        <svg {...common}>
          <rect x="4" y="3" width="16" height="18" rx="1" />
          <path d="M12 3v18M4 12h16M7 6l3 3M14 14l3 3" />
        </svg>
      );
    case "computer-cctv":
      return (
        <svg {...common}>
          <rect x="3" y="4" width="13" height="9" rx="1" />
          <path d="M7 17h5M9.5 13v4" />
          <path d="M17 9l4-1.5v5L17 11" />
        </svg>
      );
    case "catering":
      return (
        <svg {...common}>
          <path d="M3 14h18M5 14a7 7 0 0 1 14 0" />
          <path d="M12 7V5M3 18h18" />
        </svg>
      );
    case "air-conditioning":
      return (
        <svg {...common}>
          <rect x="3" y="4" width="18" height="8" rx="1.5" />
          <path d="M6 9h12M8 15c0 2-1 3-2 4M12 15v4M16 15c0 2 1 3 2 4" />
        </svg>
      );
    case "beauty-wellness":
      return (
        <svg {...common}>
          <circle cx="6.5" cy="17.5" r="2.5" />
          <circle cx="17.5" cy="17.5" r="2.5" />
          <path d="M8.5 16L18 4M15.5 16L6 4" />
        </svg>
      );
    default:
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="8" />
        </svg>
      );
  }
}