"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { AddressFields } from "@/components/address-fields";
import { LocationPicker } from "@/components/location-picker";
import { primaryButton, secondaryButton, sendJson } from "@/components/ui";
import type { Pin } from "@/lib/geo";

export type SavedAddress = { addressLine: string | null; barangay: string | null; municipality: string | null; province: string | null; pin: Pin | null };
type Boxes = { addressLine: string; barangay: string; municipality: string; province: string };

// The form inside the window. It is made new each time the window opens.
function AddressForm({ saved, onClose, onSaved }: { saved: SavedAddress; onClose: () => void; onSaved: () => void }) {
  const [v, setV] = useState<Boxes>({ addressLine: saved.addressLine ?? "", barangay: saved.barangay ?? "", municipality: saved.municipality ?? "", province: saved.province ?? "" });
  const [pin, setPin] = useState<Pin | null>(saved.pin);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failed, setFailed] = useState("");
  const [busy, setBusy] = useState(false);

  const set = (name: string, value: string) => {
    setV((x) => ({ ...x, [name]: value }));
    setErrors((x) => ({ ...x, [name]: "" }));
  };
  // a common mistake: the whole address in the Barangay box
  const province = v.province.trim().toLowerCase();
  const crowded = v.barangay.includes(",") || (province.length > 3 && v.barangay.trim().toLowerCase() !== province && v.barangay.toLowerCase().includes(province));

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setErrors({});
    setFailed("");
    const { json } = await sendJson("POST", "/api/customer/address", { ...v, latitude: pin?.lat ?? null, longitude: pin?.lng ?? null });
    setBusy(false);
    if (json?.ok) return onSaved();
    setErrors(json?.error?.fields ?? {});
    setFailed(json?.error?.message ?? "Could not save. Please try again.");
  }

  return (
    <form onSubmit={save} noValidate className="mt-4 space-y-5">
      <LocationPicker
        id="homePin"
        area="anywhere"
        label="Pin your home on the map"
        hint="Use your location, search, or tap the map. The boxes below fill in by themselves."
        value={pin}
        error={errors.pin}
        onPick={(p, found) => {
          setPin(p);
          setErrors({});
          setV((x) => ({
            // keep a street they typed now, but not the old one: they may have moved
            addressLine: x.addressLine === (saved.addressLine ?? "") ? (found.addressLine ?? "") : x.addressLine,
            barangay: found.barangay ?? x.barangay,
            municipality: found.town ?? x.municipality,
            province: found.province ?? x.province,
          }));
        }}
        onClear={() => setPin(null)}
      />
      <AddressFields values={v} errors={errors} onChange={set} />
      {crowded ? (
        <p role="status" className="rounded-md bg-[var(--carbon)] px-3 py-2 text-sm font-medium">
          Type only the name in Barangay, like Dalangin. The town and province have their own boxes.
        </p>
      ) : null}
      <p className="text-sm">Bookings you already made keep their old address.</p>
      {failed ? (
        <p role="alert" className="font-medium text-[var(--danger)]">
          {failed}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={busy} className={primaryButton}>
          {busy ? "Saving..." : "Save address"}
        </button>
        <button type="button" onClick={onClose} className={secondaryButton}>
          Cancel
        </button>
      </div>
    </form>
  );
}

// The address on the Profile card, with a button that opens the form.
export function AddressEditor({ text, saved }: { text: string; saved: SavedAddress }) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState(false);

  function show() {
    // open first, then draw the map inside, so the map knows its size
    dialog.current?.showModal();
    setOpen(true);
    setDone(false);
  }

  return (
    <>
      {text || "Not set"}
      {done ? (
        <p role="status" className="mt-2 text-sm text-[var(--teal)]">
          Address saved.
        </p>
      ) : null}
      <button type="button" onClick={show} className="mt-1 block min-h-11 text-sm font-medium underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-[var(--teal)]">
        Edit address
      </button>
      <dialog
        ref={dialog}
        // Cancel, Escape and Save all end here
        onClose={() => setOpen(false)}
        aria-labelledby="address-title"
        className="m-auto max-h-[calc(100dvh-1.5rem)] w-[min(40rem,calc(100vw-1.5rem))] max-w-none overflow-y-auto rounded-lg bg-white p-5 font-normal text-[var(--ink)] backdrop:bg-black/60 sm:p-6"
      >
        <h2 id="address-title" className="text-2xl font-extrabold tracking-tight">
          Edit address
        </h2>
        {open ? (
          <AddressForm
            saved={saved}
            onClose={() => dialog.current?.close()}
            onSaved={() => {
              dialog.current?.close();
              setDone(true);
              router.refresh();
            }}
          />
        ) : null}
      </dialog>
    </>
  );
}