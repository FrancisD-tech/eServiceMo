"use client";

import { useEffect, useId, useRef, useState } from "react";

export type Suggestion = { id: string; label: string; value: string };

type Props = {
  name: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** Return suggestions for what was typed. Called after the person stops typing. */
  getSuggestions: (text: string, signal: AbortSignal) => Promise<Suggestion[]>;
  minChars?: number;
  debounceMs?: number;
  autoComplete?: string;
  error?: string;
  hint?: string;
  /** Shown under the field when the typed text is a recognised place. */
  confirmed?: string;
  /** Shown at the bottom of the list (for example data-source credit). */
  footer?: React.ReactNode;
  /** Shown in the list when a search finds nothing. Leave out to show nothing. */
  noMatchText?: string;
};

const inputClass =
  "block w-full rounded-md border border-[var(--rule)] bg-white px-3 py-2.5 text-base " +
  "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--teal)] " +
  "aria-[invalid=true]:border-[var(--danger)]";

export function AutocompleteInput(props: Props) {
  const {
    name, label, value, onChange, getSuggestions, error, hint, confirmed,
    footer, noMatchText, autoComplete = "off", minChars = 1, debounceMs = 300,
  } = props;
  const uid = useId();
  const listId = `${uid}-list`;
  const [items, setItems] = useState<Suggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [searched, setSearched] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const controller = useRef<AbortController | null>(null);
  const latest = useRef(getSuggestions);

  useEffect(() => {
    latest.current = getSuggestions;
  });
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
      controller.current?.abort();
    },
    []
  );

  function search(text: string) {
    if (timer.current) clearTimeout(timer.current);
    controller.current?.abort();
    if (text.trim().length < minChars) {
      setItems([]);
      setOpen(false);
      setSearched(false);
      return;
    }
    timer.current = setTimeout(async () => {
      const ctrl = new AbortController();
      controller.current = ctrl;
      try {
        const found = await latest.current(text, ctrl.signal);
        if (ctrl.signal.aborted) return;
        setItems(found);
        setActive(-1);
        setSearched(true);
        setOpen(true);
      } catch {
        if (!ctrl.signal.aborted) {
          setItems([]);
          setOpen(false);
        }
      }
    }, debounceMs);
  }

  function pick(s: Suggestion) {
    if (timer.current) clearTimeout(timer.current);
    controller.current?.abort();
    onChange(s.value);
    setItems([]);
    setOpen(false);
    setSearched(false);
    setActive(-1);
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown" && items.length > 0) {
      e.preventDefault();
      setOpen(true);
      setActive((a) => (a + 1) % items.length);
    } else if (e.key === "ArrowUp" && items.length > 0) {
      e.preventDefault();
      setOpen(true);
      setActive((a) => (a <= 0 ? items.length - 1 : a - 1));
    } else if (e.key === "Enter" && open && active >= 0 && items[active]) {
      e.preventDefault();
      pick(items[active]);
    } else if (e.key === "Escape" && open) {
      e.preventDefault();
      setOpen(false);
    }
  }

  const showNoMatch = open && searched && items.length === 0 && !!noMatchText;
  const expanded = open && (items.length > 0 || showNoMatch);
  const describedBy = [hint ? `${uid}-hint` : "", confirmed ? `${uid}-ok` : "", error ? `${uid}-err` : ""]
    .filter(Boolean)
    .join(" ");

  return (
    <div className="relative">
      <label htmlFor={uid} className="text-sm font-medium">
        {label}
      </label>
      <input
        id={uid}
        name={name}
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
          search(e.target.value);
        }}
        onKeyDown={onKeyDown}
        onFocus={() => {
          if (items.length > 0) setOpen(true);
        }}
        onBlur={() => setOpen(false)}
        autoComplete={autoComplete}
        role="combobox"
        aria-expanded={expanded}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={expanded && active >= 0 ? `${uid}-opt-${active}` : undefined}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy || undefined}
        className={`${inputClass} mt-1`}
      />

      {expanded ? (
        <div className="absolute inset-x-0 top-full z-20 mt-1 max-h-72 overflow-auto rounded-md border border-[var(--rule)] bg-white shadow-sm">
          <ul id={listId} role="listbox" aria-label={`${label} suggestions`}>
            {items.map((s, i) => (
              <li
                key={s.id}
                id={`${uid}-opt-${i}`}
                role="option"
                aria-selected={i === active}
                // mousedown (not click) so the input keeps focus and onBlur doesn't close the list first
                onMouseDown={(e) => {
                  e.preventDefault();
                  pick(s);
                }}
                onMouseEnter={() => setActive(i)}
                className="cursor-pointer border-b border-[var(--rule)] px-3 py-2.5 text-base last:border-b-0 aria-selected:bg-[var(--glass)]"
              >
                {s.label}
              </li>
            ))}
          </ul>
          {showNoMatch ? <p className="px-3 py-2.5 text-sm">{noMatchText}</p> : null}
          {footer && items.length > 0 ? (
            <p className="border-t border-[var(--rule)] px-3 py-1.5 text-xs">{footer}</p>
          ) : null}
        </div>
      ) : null}

      <p className="sr-only" role="status" aria-live="polite">
        {expanded && items.length > 0 ? `${items.length} suggestions. Use the arrow keys to choose.` : ""}
      </p>

      {hint ? (
        <p id={`${uid}-hint`} className="mt-1 text-sm">
          {hint}
        </p>
      ) : null}
      {confirmed ? (
        <p id={`${uid}-ok`} className="mt-1 text-sm font-medium text-[var(--teal)]">
          {confirmed}
        </p>
      ) : null}
      {error ? (
        <p id={`${uid}-err`} className="mt-1 text-sm font-medium text-[var(--danger)]">
          {error}
        </p>
      ) : null}
    </div>
  );
}