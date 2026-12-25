"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { FieldError, inputClass, primaryButton, secondaryButton, sendJson } from "@/components/ui";
import { formatPeso, formatUnitPrice, type AddonRole, type PriceUnit, type Service } from "@/lib/business/format";
import { ADDON_PRESETS, CATERING_KINDS, DISH_CATEGORIES, groupDishes, isUnpriced, sizeText, type CateringKind } from "@/lib/catering";

// The catering owner's menu: packages, dishes (with sizes) and add-ons.

type SizeRow = { label: string; serves: string; price: string };
type FormValues = {
  kind: CateringKind;
  name: string;
  description: string;
  price: string;
  minGuests: string;
  includes: string;
  category: string;
  sizes: SizeRow[];
  priceUnit: PriceUnit;
  addonRole: AddonRole | null;
};

const blank = (kind: CateringKind): FormValues => ({
  kind,
  name: "",
  description: "",
  price: "",
  minGuests: "",
  includes: "",
  category: "",
  sizes: [{ label: "Regular", serves: "", price: "" }],
  priceUnit: "fixed",
  addonRole: null,
});

function toForm(s: Service): FormValues {
  return {
    kind: s.kind === "package" || s.kind === "dish" || s.kind === "addon" ? s.kind : "dish",
    name: s.name,
    description: s.description ?? "",
    price: isUnpriced(s) ? "" : String(s.priceFrom),
    minGuests: s.minGuests ? String(s.minGuests) : "",
    includes: s.includes ?? "",
    category: s.category ?? "",
    sizes: s.sizes?.length ? s.sizes.map((z) => ({ label: z.label, serves: z.serves ? String(z.serves) : "", price: String(z.price) })) : [{ label: "Regular", serves: "", price: String(s.priceFrom) }],
    priceUnit: s.priceUnit,
    addonRole: s.addonRole,
  };
}

type SaveResult = { errors?: Record<string, string>; message?: string } | null;

function ItemForm({ idPrefix, initial, submitLabel, onSubmit, onCancel }: { idPrefix: string; initial: FormValues; submitLabel: string; onSubmit: (v: FormValues) => Promise<SaveResult>; onCancel: () => void }) {
  const [v, setV] = useState<FormValues>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);
  const id = (n: string) => `${idPrefix}-${n}`;
  const kind = v.kind;

  function set<K extends keyof FormValues>(k: K, val: FormValues[K]) {
    setV((x) => ({ ...x, [k]: val }));
    setErrors((e) => ({ ...e, [k]: "" }));
    setFormError("");
  }
  function setSize(i: number, k: keyof SizeRow, val: string) {
    setV((x) => ({ ...x, sizes: x.sizes.map((z, j) => (j === i ? { ...z, [k]: val } : z)) }));
    setErrors((e) => ({ ...e, [`sizes.${i}.${k}`]: "", sizes: "" }));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    const result = await onSubmit(v);
    setBusy(false);
    if (result) {
      setErrors(result.errors ?? {});
      setFormError(result.message ?? "");
      requestAnimationFrame(() => document.querySelector<HTMLElement>(`#${idPrefix}-form [aria-invalid="true"]`)?.focus());
    }
  }

  const field = (name: string) => ({
    "aria-invalid": errors[name] ? true : undefined,
    "aria-describedby": errors[name] ? id(`${name.replace(/\./g, "-")}-e`) : undefined,
  });
  const err = (name: string) => <FieldError id={id(`${name.replace(/\./g, "-")}-e`)} text={errors[name]} />;

  return (
    <form id={`${idPrefix}-form`} onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <label htmlFor={id("name")} className="text-sm font-medium">
          Name
        </label>
        <input
          id={id("name")}
          value={v.name}
          maxLength={80}
          onChange={(e) => set("name", e.target.value)}
          placeholder={kind === "package" ? "e.g. Fiesta package" : kind === "dish" ? "e.g. Whole lechon" : "e.g. Serving staff"}
          className={inputClass}
          {...field("name")}
        />
        {err("name")}
      </div>

      {kind === "package" ? (
        <>
          <div>
            <label htmlFor={id("price")} className="text-sm font-medium">
              Price per guest (₱)
            </label>
            <input id={id("price")} inputMode="decimal" value={v.price} onChange={(e) => set("price", e.target.value)} placeholder="350" className={inputClass} {...field("price")} />
            {err("price")}
          </div>
          <div>
            <label htmlFor={id("minGuests")} className="text-sm font-medium">
              Minimum guests <span className="font-normal">(optional)</span>
            </label>
            <input id={id("minGuests")} inputMode="numeric" value={v.minGuests} onChange={(e) => set("minGuests", e.target.value)} placeholder="30" className={inputClass} {...field("minGuests")} />
            {err("minGuests")}
          </div>
          <div className="sm:col-span-2">
            <label htmlFor={id("includes")} className="text-sm font-medium">
              What&apos;s included
            </label>
            <textarea id={id("includes")} rows={4} maxLength={600} value={v.includes} onChange={(e) => set("includes", e.target.value)} placeholder={"One per line, e.g.\nLechon belly\nPancit canton\nRice\nLeche flan"} className={inputClass} {...field("includes")} />
            {err("includes")}
          </div>
        </>
      ) : null}

      {kind === "dish" ? (
        <>
          <div className="sm:col-span-2">
            <label htmlFor={id("category")} className="text-sm font-medium">
              Category <span className="font-normal">(optional)</span>
            </label>
            <input id={id("category")} list={id("cats")} value={v.category} maxLength={40} onChange={(e) => set("category", e.target.value)} placeholder="Pick one or type a new one" className={inputClass} {...field("category")} />
            <datalist id={id("cats")}>
              {DISH_CATEGORIES.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
            {err("category")}
          </div>
          <fieldset className="sm:col-span-2">
            <legend className="text-sm font-medium">Sizes and prices</legend>
            <p className="text-sm text-[var(--ink)]/70">One row is enough if it comes in one size. &quot;Good for&quot; helps customers pick.</p>
            <ul className="mt-2 space-y-2">
              {v.sizes.map((z, i) => (
                <li key={i} className="grid grid-cols-[minmax(0,1fr)_5.5rem_7rem_2.75rem] items-start gap-2">
                  <div>
                    <label htmlFor={id(`s${i}-label`)} className="sr-only">
                      Size {i + 1} name
                    </label>
                    <input id={id(`s${i}-label`)} value={z.label} maxLength={30} onChange={(e) => setSize(i, "label", e.target.value)} placeholder="e.g. Large" className={inputClass} {...field(`sizes.${i}.label`)} />
                    {err(`sizes.${i}.label`)}
                  </div>
                  <div>
                    <label htmlFor={id(`s${i}-serves`)} className="sr-only">
                      Size {i + 1} good for how many guests
                    </label>
                    <input id={id(`s${i}-serves`)} inputMode="numeric" value={z.serves} onChange={(e) => setSize(i, "serves", e.target.value)} placeholder="Good for" className={inputClass} {...field(`sizes.${i}.serves`)} />
                    {err(`sizes.${i}.serves`)}
                  </div>
                  <div>
                    <label htmlFor={id(`s${i}-price`)} className="sr-only">
                      Size {i + 1} price in pesos
                    </label>
                    <input id={id(`s${i}-price`)} inputMode="decimal" value={z.price} onChange={(e) => setSize(i, "price", e.target.value)} placeholder="₱ price" className={inputClass} {...field(`sizes.${i}.price`)} />
                    {err(`sizes.${i}.price`)}
                  </div>
                  <button
                    type="button"
                    onClick={() => setV((x) => ({ ...x, sizes: x.sizes.filter((_, j) => j !== i) }))}
                    disabled={v.sizes.length <= 1}
                    className="mt-1 flex h-11 w-11 items-center justify-center rounded-md text-xl focus-visible:outline-2 focus-visible:outline-[var(--teal)] disabled:opacity-30"
                  >
                    <span aria-hidden="true">×</span>
                    <span className="sr-only">Remove size {z.label || i + 1}</span>
                  </button>
                </li>
              ))}
            </ul>
            {v.sizes.length < 8 ? (
              <button
                type="button"
                onClick={() => setV((x) => ({ ...x, sizes: [...x.sizes, { label: "", serves: "", price: "" }] }))}
                className="mt-2 min-h-11 text-sm font-medium underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-[var(--teal)]"
              >
                Add a size
              </button>
            ) : null}
            {err("sizes")}
          </fieldset>
        </>
      ) : null}

      {kind === "addon" && v.addonRole === "decor" ? (
        <p className="rounded-lg bg-[var(--glass)] p-3 text-sm sm:col-span-2">
          No price here. Customers only say yes or no and describe what they like. You call or visit them, then put the price in the quotation.
        </p>
      ) : null}
      {kind === "addon" && v.addonRole !== "decor" ? (
        <>
          <div>
            <label htmlFor={id("price")} className="text-sm font-medium">
              Price (₱) {v.addonRole === "crew" ? <span className="font-normal">(blank = you price it in the quotation)</span> : null}
            </label>
            <input id={id("price")} inputMode="decimal" value={v.price} onChange={(e) => set("price", e.target.value)} placeholder="1500" className={inputClass} {...field("price")} />
            {err("price")}
          </div>
          <fieldset>
            <legend className="text-sm font-medium">Charged</legend>
            <div className="mt-1 flex gap-2">
              {(
                [
                  ["fixed", "Once per event"],
                  ["per_guest", "Per guest"],
                ] as const
              ).map(([val, text]) => (
                <label key={val} className={`flex min-h-11 flex-1 cursor-pointer items-center gap-2 rounded-lg border px-3 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[var(--teal)] ${v.priceUnit === val ? "border-[var(--ink)]" : "border-[var(--rule)]"}`}>
                  <input type="radio" name={id("unit")} checked={v.priceUnit === val} onChange={() => set("priceUnit", val)} className="accent-[var(--teal)]" />
                  <span className="text-sm">{text}</span>
                </label>
              ))}
            </div>
          </fieldset>
        </>
      ) : null}

      <div className="sm:col-span-2">
        <label htmlFor={id("description")} className="text-sm font-medium">
          Note for customers <span className="font-normal">(optional)</span>
        </label>
        <textarea id={id("description")} rows={2} maxLength={300} value={v.description} onChange={(e) => set("description", e.target.value)} className={inputClass} {...field("description")} />
        {err("description")}
      </div>

      {formError ? (
        <p role="alert" className="font-medium text-[var(--danger)] sm:col-span-2">
          {formError}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-3 sm:col-span-2">
        <button type="submit" disabled={busy} className={primaryButton}>
          {busy ? "Saving..." : submitLabel}
        </button>
        <button type="button" onClick={onCancel} className={secondaryButton}>
          Cancel
        </button>
      </div>
    </form>
  );
}

// the request body for the API (sizes only for dishes)
function bodyOf(v: FormValues) {
  return {
    kind: v.kind,
    name: v.name,
    description: v.description,
    price: v.price,
    minGuests: v.minGuests,
    includes: v.includes,
    category: v.category,
    sizes: v.kind === "dish" ? v.sizes : undefined,
    priceUnit: v.priceUnit,
    addonRole: v.addonRole,
  };
}

function priceLine(s: Service): string {
  if (isUnpriced(s)) return "Priced in the quotation";
  if (s.kind === "dish" && s.sizes?.length) {
    const low = Math.min(...s.sizes.map((z) => z.price));
    return s.sizes.length > 1 ? `From ${formatPeso(low)}` : formatPeso(low);
  }
  return formatUnitPrice(s.priceFrom, s.priceUnit);
}

export function CateringManager({ services }: { services: Service[] }) {
  const router = useRouter();
  const [adding, setAdding] = useState<{ key: string; initial: FormValues } | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [rowError, setRowError] = useState<Record<string, string>>({});
  const [toggling, setToggling] = useState<string | null>(null);

  const of = (k: CateringKind) => services.filter((s) => s.kind === k);
  const older = services.filter((s) => s.kind === "service");
  const haveAddon = new Set(of("addon").map((s) => s.name.trim().toLowerCase()));
  const haveRole = new Set(of("addon").map((s) => s.addonRole));
  const addonSuggestions = ADDON_PRESETS.filter((p) => (p.role ? !haveRole.has(p.role) : !haveAddon.has(p.name.toLowerCase())));

  async function save(method: "POST" | "PATCH", path: string, v: FormValues): Promise<SaveResult> {
    const { status, json } = await sendJson(method, path, bodyOf(v));
    if ((status === 201 || status === 200) && json?.ok) {
      setAdding(null);
      setEditing(null);
      router.refresh();
      return null;
    }
    return { errors: json?.error?.fields, message: json?.error?.message ?? "Could not save. Please try again." };
  }

  async function toggle(s: Service) {
    setToggling(s.id);
    setRowError((e) => ({ ...e, [s.id]: "" }));
    const { status, json } = await sendJson("PATCH", `/api/business/services/${s.id}`, { isActive: !s.isActive });
    setToggling(null);
    if (status === 200 && json?.ok) router.refresh();
    else setRowError((e) => ({ ...e, [s.id]: json?.error?.message ?? "Could not change it. Please try again." }));
  }

  function open(key: string, initial: FormValues) {
    setEditing(null);
    setAdding({ key, initial });
    requestAnimationFrame(() => document.getElementById(`add-${initial.kind}`)?.scrollIntoView({ behavior: "smooth", block: "center" }));
  }

  function card(s: Service) {
    return (
      <li key={s.id} className={`rounded-xl border border-[var(--rule)] bg-white p-5 ${s.isActive ? "" : "opacity-75"}`}>
        {editing === s.id ? (
          <ItemForm idPrefix={`e-${s.id}`} initial={toForm(s)} submitLabel="Save changes" onSubmit={(v) => save("PATCH", `/api/business/services/${s.id}`, v)} onCancel={() => setEditing(null)} />
        ) : (
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <p className="text-lg font-semibold [overflow-wrap:anywhere]">{s.name}</p>
              <p className="mt-0.5 font-semibold tabular-nums">
                {priceLine(s)}
                {s.kind === "package" && s.minGuests ? <span className="font-normal"> · at least {s.minGuests} guests</span> : null}
              </p>
              {s.kind === "package" && s.includes ? <p className="mt-1 whitespace-pre-line text-sm [overflow-wrap:anywhere]">{s.includes}</p> : null}
              {s.kind === "dish" && s.sizes && s.sizes.length > 1 ? (
                <ul className="mt-1 text-sm">
                  {s.sizes.map((z) => (
                    <li key={z.label} className="tabular-nums">
                      {sizeText(z)}: {formatPeso(z.price)}
                    </li>
                  ))}
                </ul>
              ) : null}
              {s.description ? <p className="mt-1 text-sm text-[var(--ink)]/70 [overflow-wrap:anywhere]">{s.description}</p> : null}
              <div className="mt-2 flex flex-wrap gap-2 text-sm">
                {s.addonRole ? <span className="rounded-full bg-[var(--glass)] px-2.5 py-0.5">Asked as yes or no</span> : null}
                <span className={`rounded-full px-2.5 py-0.5 ${s.isActive ? "bg-[var(--teal)] text-white" : "border border-[var(--rule)]"}`}>{s.isActive ? "Shown to customers" : "Hidden"}</span>
              </div>
              {rowError[s.id] ? (
                <p role="alert" className="mt-2 text-sm font-medium text-[var(--danger)]">
                  {rowError[s.id]}
                </p>
              ) : null}
            </div>
            <div className="flex shrink-0 gap-2">
              {s.kind !== "service" ? (
                <button type="button" onClick={() => { setAdding(null); setEditing(s.id); }} className={secondaryButton}>
                  Edit<span className="sr-only"> {s.name}</span>
                </button>
              ) : null}
              <button type="button" onClick={() => toggle(s)} disabled={toggling === s.id} className={secondaryButton}>
                {toggling === s.id ? "Saving..." : s.isActive ? "Hide" : "Show"}
                <span className="sr-only"> {s.name}</span>
              </button>
            </div>
          </div>
        )}
      </li>
    );
  }

  return (
    <div className="space-y-10">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Services</h1>
        <p className="mt-1 max-w-2xl">Your catering menu. Customers see an estimate when they book; you confirm the final price in the quotation.</p>
      </div>

      {CATERING_KINDS.map(({ kind, title, one, blurb }) => {
        const items = of(kind);
        const formHere = adding && adding.initial.kind === kind;
        return (
          <section key={kind} aria-labelledby={`${kind}-h`} className="space-y-3">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 id={`${kind}-h`} className="text-xl font-bold tracking-tight">
                  {title}
                </h2>
                <p className="text-sm text-[var(--ink)]/70">{blurb}</p>
              </div>
              {!formHere ? (
                <button type="button" onClick={() => open(`blank-${kind}`, blank(kind))} className={secondaryButton}>
                  Add a {one}
                </button>
              ) : null}
            </div>

            {kind === "addon" && addonSuggestions.length && !formHere ? (
              <ul className="flex flex-wrap gap-2" aria-label="Common add-ons">
                {addonSuggestions.map((p) => (
                  <li key={p.name}>
                    <button
                      type="button"
                      onClick={() => open(p.name, { ...blank("addon"), name: p.name, priceUnit: p.priceUnit, addonRole: p.role, description: p.description })}
                      className="inline-flex min-h-11 items-center gap-2 rounded-full border border-dashed border-[var(--ink)] px-4 text-sm font-medium hover:bg-[var(--glass)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--teal)]"
                    >
                      <span aria-hidden="true">+</span>
                      <span className="sr-only">Add </span>
                      {p.name}
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}

            {formHere ? (
              <div id={`add-${kind}`} className="rounded-xl border border-[var(--ink)] bg-white p-5 sm:p-6">
                <h3 className="mb-4 text-lg font-bold tracking-tight">{adding.initial.name ? `Add ${adding.initial.name}` : `New ${one}`}</h3>
                <ItemForm key={adding.key} idPrefix={`new-${kind}`} initial={adding.initial} submitLabel={`Add ${one}`} onSubmit={(v) => save("POST", "/api/business/services", v)} onCancel={() => setAdding(null)} />
              </div>
            ) : null}

            {items.length === 0 && !formHere ? (
              <p className="rounded-xl border border-dashed border-[var(--rule)] bg-white p-5 text-sm">No {title.toLowerCase()} yet.</p>
            ) : kind === "dish" ? (
              groupDishes(items).map((g) => (
                <div key={g.category}>
                  <h3 className="mb-2 text-sm font-semibold">{g.category}</h3>
                  <ul className="space-y-3">{g.items.map(card)}</ul>
                </div>
              ))
            ) : (
              <ul className="space-y-3">{items.map(card)}</ul>
            )}
          </section>
        );
      })}

      {older.length ? (
        <section aria-labelledby="older-h" className="space-y-3">
          <h2 id="older-h" className="text-xl font-bold tracking-tight">
            Older services
          </h2>
          <p className="text-sm text-[var(--ink)]/70">Made with the old form. Customers don&apos;t see these on your catering menu. Add them again as a package, dish or add-on, then hide these.</p>
          <ul className="space-y-3">{older.map(card)}</ul>
        </section>
      ) : null}
    </div>
  );
}