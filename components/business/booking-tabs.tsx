"use client";

import { useRef, useState } from "react";

// The parts of the owner's booking page. All of them stay on the page, so
// nothing typed is lost when the owner looks at another tab.
// On wide screens the request is always beside the tabs; on phones it is a tab.

type TabId = "todo" | "request" | "money" | "history";
const LABELS: Record<TabId, string> = { todo: "To do", request: "Request", money: "Money", history: "History" };
const IDS: TabId[] = ["todo", "request", "money", "history"];

const STYLE = `
  .owner-cards section, .owner-cards details { border-radius: 4px; }
  .plain-cards > section { border-color: transparent; }
`;

export function BookingTabs({ todo, request, money, history }: Record<TabId, React.ReactNode>) {
  const [active, setActive] = useState<TabId>("todo");
  const buttons = useRef<Partial<Record<TabId, HTMLButtonElement | null>>>({});
  const content = { todo, request, money, history };

  // arrow keys move between the tabs that are visible
  function onKey(e: React.KeyboardEvent) {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const shown = IDS.filter((id) => buttons.current[id]?.offsetParent);
    const next = shown[(shown.indexOf(active) + step + shown.length) % shown.length] ?? "todo";
    setActive(next);
    buttons.current[next]?.focus();
  }

  const look = (id: TabId) => {
    if (id === active) return "border-[var(--ink)] font-bold";
    // the request has no tab on wide screens, so "To do" is the open one there
    if (id === "todo" && active === "request") return "border-transparent lg:border-[var(--ink)] lg:font-bold";
    return "border-transparent hover:border-[var(--ink)]/30";
  };
  const show = (id: TabId) => {
    if (id === "request") return active === "request" ? "" : "hidden lg:block";
    if (id === active) return "";
    return id === "todo" && active === "request" ? "hidden lg:block" : "hidden";
  };

  return (
    <div className="owner-cards">
      <style>{STYLE}</style>
      <div className="grid gap-x-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] lg:items-start">
        <div className="min-w-0">
          <div role="tablist" aria-label="Parts of this booking" onKeyDown={onKey} className="flex border-b-2 border-[var(--rule)] sm:gap-2">
            {IDS.map((id) => (
              <button
                key={id}
                ref={(el) => {
                  buttons.current[id] = el;
                }}
                type="button"
                role="tab"
                id={`tab-${id}`}
                aria-selected={id === active}
                aria-controls={`panel-${id}`}
                tabIndex={id === active ? 0 : -1}
                onClick={() => setActive(id)}
                className={`-mb-0.5 min-h-12 flex-1 whitespace-nowrap border-b-4 px-2 text-center transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--teal)] sm:flex-none sm:px-4 sm:text-lg ${look(id)} ${id === "request" ? "lg:hidden" : ""}`}
              >
                {LABELS[id]}
              </button>
            ))}
          </div>
          {(["todo", "money", "history"] as const).map((id) => (
            <div key={id} role="tabpanel" id={`panel-${id}`} aria-labelledby={`tab-${id}`} className={`mt-6 ${show(id)}`}>
              {content[id]}
            </div>
          ))}
        </div>
        <div role="tabpanel" id="panel-request" aria-label="Request" className={`mt-6 min-w-0 lg:mt-0 ${show("request")}`}>
          {content.request}
        </div>
      </div>
    </div>
  );
}