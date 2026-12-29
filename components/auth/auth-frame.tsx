import { BrandLink } from "@/components/brand-shell";

// The look of the pages before login: Log in, Create account, Reset password.
// Wide screens: a yellow side with a paper form, and the real form beside it.
// Phones: only the real form.

const STYLE = `
  .auth :is(input:not([type="radio"], [type="checkbox"], [type="file"]), select) { min-height: 3rem; transition: border-color 0.2s, box-shadow 0.2s; }
  .auth :is(input:not([type="radio"], [type="checkbox"], [type="file"]), select):focus-visible { outline: 2px solid transparent; border-color: var(--ink); box-shadow: 0 0 0 3px var(--carbon); }
  .auth-button { min-height: 3rem; background-image: linear-gradient(var(--teal), var(--teal)); background-repeat: no-repeat; background-size: 0 100%; }
  .auth-button:hover:not(:disabled) { background-size: 100% 100%; }
  .auth-stamp { transform: rotate(-5deg); }
  @keyframes auth-in { from { opacity: 0; transform: translateX(28px); } }
  @keyframes auth-write { from { clip-path: inset(0 100% 0 0); } to { clip-path: inset(0); } }
  @keyframes auth-stamp { from { opacity: 0; transform: rotate(8deg) scale(2); } }
  @keyframes auth-copy { from { transform: none; } }
  @keyframes auth-nudge { 25% { transform: translateX(-5px); } 75% { transform: translateX(5px); } }
  @media (prefers-reduced-motion: no-preference) {
    .auth-button { transition: background-size 0.35s cubic-bezier(0.2, 0.8, 0.2, 1), transform 0.15s; }
    .auth-button:active:not(:disabled) { transform: scale(0.98); }
    .auth-step { animation: auth-in 0.45s cubic-bezier(0.2, 0.8, 0.2, 1); }
    .auth-write { animation: auth-write 0.5s ease-out both; }
    .auth-stamp { animation: auth-stamp 0.35s cubic-bezier(0.5, 0, 0.9, 0.6) both; }
    .auth-copy { animation: auth-copy 0.9s cubic-bezier(0.2, 0.8, 0.2, 1) both; }
    .auth [role="alert"] { animation: auth-nudge 0.25s ease-in-out 2; }
  }
`;

type FrameProps = {
  title: string;
  // the link at the top: "Log in" or "Create account"
  nav: React.ReactNode;
  // big text on the yellow side
  lead: string;
  paper: React.ReactNode;
  // wide = room for the map and address fields
  wide?: boolean;
  children: React.ReactNode;
};

export function AuthFrame({ title, nav, lead, paper, wide = false, children }: FrameProps) {
  return (
    <div className="auth lg:grid lg:min-h-screen lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
      <style>{STYLE}</style>
      <div className="bg-[var(--carbon)] lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col lg:overflow-hidden">
        <header className="flex items-center justify-between gap-2 px-3 py-3 sm:px-8 lg:py-6">
          {/* the white label keeps the logo's real colors on the yellow */}
          <div className="min-w-0 rounded-md bg-white px-2 py-1.5 sm:px-3">
            <BrandLink />
          </div>
          <nav className="lg:hidden">{nav}</nav>
        </header>
        <div aria-hidden="true" className="hidden flex-1 flex-col justify-center gap-10 px-8 pb-12 lg:flex xl:px-14">
          <p className="max-w-[26rem] text-4xl font-extrabold leading-[1.05] tracking-[-0.03em] xl:text-5xl">{lead}</p>
          {paper}
        </div>
      </div>
      <div className="lg:flex lg:flex-col">
        <nav className="hidden justify-end px-8 py-6 lg:flex">{nav}</nav>
        <main className={`mx-auto w-full px-5 pb-20 pt-8 ${wide ? "max-w-xl lg:pt-4" : "max-w-md lg:my-auto lg:pt-0"}`}>
          <h1 className="text-4xl font-extrabold tracking-[-0.03em] sm:text-5xl">{title}</h1>
          {children}
        </main>
      </div>
    </div>
  );
}

export type PaperRow = { label: string; value: string };

// The paper form with its two copies. A line writes itself when it gets a value.
export function Paper({ title, tag, rows, stamp, slow = false }: { title: string; tag?: string; rows: PaperRow[]; stamp?: string | null; slow?: boolean }) {
  return (
    <div className="relative mr-8 max-w-[25rem]">
      <div className="auth-copy absolute inset-0 translate-x-7 translate-y-7 rotate-[4deg] rounded border border-[var(--ink)]/15 bg-[var(--pink)]" />
      <div className="auth-copy absolute inset-0 translate-x-3.5 translate-y-3.5 rotate-2 rounded border border-[var(--ink)]/15 bg-[var(--glass)]" />
      <div className="relative rounded border border-[var(--ink)]/15 bg-white p-6 pb-20 shadow-[0_14px_40px_-18px_rgba(16,48,58,0.5)]">
        <div className="flex items-baseline justify-between border-b-2 border-[var(--ink)] pb-3">
          <p className="text-2xl font-bold">{title}</p>
          {tag ? <p className="text-sm">{tag}</p> : null}
        </div>
        <dl>
          {rows.map((r, i) => (
            <div key={r.label} className="flex min-h-11 items-center justify-between gap-6 border-b border-dashed border-[var(--ink)]/25">
              <dt className="shrink-0 text-sm">{r.label}</dt>
              {r.value ? (
                <dd className="auth-write min-w-0 truncate font-semibold tabular-nums" style={slow ? { animationDelay: `${500 + i * 350}ms` } : undefined}>
                  {r.value}
                </dd>
              ) : null}
            </div>
          ))}
        </dl>
        {stamp ? (
          <p key={stamp} className="auth-stamp absolute bottom-5 right-5 rounded border-[3px] border-[var(--teal)] bg-white px-4 py-1.5 text-xl font-bold text-[var(--teal)]" style={slow ? { animationDelay: `${600 + rows.length * 350}ms` } : undefined}>
            {stamp}
          </p>
        ) : null}
      </div>
    </div>
  );
}

// The sample beside Log in and Reset password.
export function SampleJob() {
  return (
    <Paper
      title="Job order"
      tag="Sample"
      slow
      rows={[
        { label: "Request", value: "Aircon cleaning" },
        { label: "Quotation", value: "\u20B11,800.00" },
        { label: "Crew", value: "Marco, technician" },
        { label: "Status", value: "Work finished" },
      ]}
      stamp="Fully paid"
    />
  );
}