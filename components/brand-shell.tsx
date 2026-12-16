import Image from "next/image";
import Link from "next/link";
import { fontClassNames } from "@/lib/brand-fonts";

// Header links on the register, login and reset pages: a full-size tap target
// that never wraps onto two lines.
export const headerLinkClass =
  "inline-flex min-h-11 items-center whitespace-nowrap rounded-md border border-[var(--ink)] px-4 text-sm font-medium " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--teal)] " +
  "sm:border-transparent sm:px-3 sm:underline-offset-4 sm:hover:underline";

export const focusRing =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--teal)]";

// The logo artwork. The file has white padding, so it is cropped to the
// artwork and the white blends into whatever light surface it sits on.
export function LogoMark({ className = "h-8 sm:h-9" }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`relative block shrink-0 overflow-hidden ${className}`}
      style={{ aspectRatio: "1331 / 1269" }}
    >
      <Image
        src="/logo.jpg"
        alt=""
        width={2048}
        height={2048}
        sizes="60px"
        priority
        className="absolute max-w-none mix-blend-multiply"
        style={{
          width: "153.87%",
          height: "auto",
          left: "-22.16%",
          top: "-31.36%",
        }}
      />
    </span>
  );
}

// Logo + name, linking home.
export function BrandLink() {
  return (
    <Link
      href="/"
      className={`flex min-w-0 items-center gap-2 whitespace-nowrap rounded-md text-lg font-bold tracking-tight sm:gap-2.5 sm:text-xl ${focusRing}`}
    >
      <LogoMark />
      eServiceMo
    </Link>
  );
}

// Brand colors and fonts for everything inside it.
export function BrandRoot({ children }: { children: React.ReactNode }) {
  return (
    <div
      className={`${fontClassNames} brand min-h-screen bg-[var(--glass)] text-[var(--ink)]`}
      style={{ fontFamily: "var(--font-display), system-ui, sans-serif" }}
    >
      <style>{`
        .brand {
          --glass: #eaf3f2;
          --ink: #10303a;
          --ink-2: #1b4552;
          --rule: #b8c6ca;
          --teal: #0e6b73;
          --carbon: #f6dc7a;
          --pink: #f4cfcb;
          --danger: #9b1c1c;
        }
      `}</style>
      {children}
    </div>
  );
}

// Page frame for the register, login and reset pages: brand root + top bar.
export function BrandShell({
  children,
  nav,
}: {
  children: React.ReactNode;
  nav?: React.ReactNode;
}) {
  return (
    <BrandRoot>
      <header className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-4 sm:px-8 sm:py-5">
        <BrandLink />
        {nav ? <nav className="flex shrink-0 items-center gap-3 whitespace-nowrap">{nav}</nav> : null}
      </header>
      {children}
    </BrandRoot>
  );
}