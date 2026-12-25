"use client";

import "leaflet/dist/leaflet.css";
import type { Circle, Map as LeafletMap, Marker } from "leaflet";
import { useEffect, useRef, useState } from "react";
import { IPIL_BOUNDS, IPIL_CENTER, formatPin, pinAllowed, type Pin, type PinArea } from "@/lib/geo";

// Map where the person drops a pin. They can use their device location,
// search for a place, tap the map, or drag the pin.
// area="ipil" keeps the pin inside Ipil (businesses). area="anywhere" doesn't.

// barangay is only filled when the map is sure (the pin is inside its boundary)
export type PinFound = { addressLine: string | null; barangay: string | null; town: string | null; province: string | null };
type Guess = { pin: Pin; found: PinFound; name: string };
type SearchHit = { id: string; label: string; lat?: number; lng?: number };

const PIN_ICON_HTML =
  '<svg viewBox="0 0 32 44" width="32" height="44" aria-hidden="true"><path d="M16 1C7.7 1 1 7.6 1 15.9 1 27 16 43 16 43s15-16 15-27.1C31 7.6 24.3 1 16 1z" fill="#0f3540" stroke="#fff" stroke-width="2"/><circle cx="16" cy="16" r="6" fill="#f5c84c"/></svg>';

const EMPTY: PinFound = { addressLine: null, barangay: null, town: null, province: null };

export function LocationPicker({
  id,
  label,
  area,
  value,
  onPick,
  onClear,
  error,
  hint,
}: {
  id: string;
  label: string;
  area: PinArea;
  value: Pin | null;
  onPick: (pin: Pin, found: PinFound) => void;
  onClear: () => void;
  error?: string;
  hint?: string;
}) {
  const mapEl = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const markerRef = useRef<Marker | null>(null);
  const placeRef = useRef<(pin: Pin, zoom?: number) => void>(() => {});
  const circleRef = useRef<Circle | null>(null);
  const showAccuracyRef = useRef<(pin: Pin | null, meters?: number) => void>(() => {});
  const [guess, setGuess] = useState<Guess | null>(null);
  // only the answer for the latest pin counts (a slow older one is ignored)
  const lookupId = useRef(0);
  const [status, setStatus] = useState<{ kind: "info" | "error"; text: string } | null>(null);
  const [locating, setLocating] = useState(false);
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<SearchHit[] | null>(null);
  const [searching, setSearching] = useState(false);

  const outsideText = "That spot is outside Ipil. Businesses must be in Ipil.";

  // After a pin is set, ask the server for the address of that spot.
  async function choose(pin: Pin, note?: string) {
    const myId = ++lookupId.current;
    setGuess(null);
    setStatus({ kind: "info", text: "Pinned. Looking up the address..." });
    let found = EMPTY;
    let nearest: string | null = null;
    let enabled = true;
    try {
      const res = await fetch(`/api/locations/reverse?lat=${pin.lat}&lng=${pin.lng}`);
      const json = (await res.json()) as { ok?: boolean; enabled?: boolean; barangayGuess?: string | null } & Partial<PinFound>;
      if (json.ok) {
        enabled = json.enabled !== false;
        found = { addressLine: json.addressLine ?? null, barangay: json.barangay ?? (enabled ? "" : null), town: json.town ?? null, province: json.province ?? null };
        nearest = json.barangayGuess ?? null;
      }
    } catch {
      // the pin still counts, they can type the address
    }
    if (myId !== lookupId.current) return; // the pin moved again meanwhile
    onPick(pin, found);

    const before = note ? `${note} ` : "";
    if (!enabled) {
      setStatus({ kind: "info", text: `${before}Pinned. Type the address below.` });
    } else if (found.barangay) {
      const where = [`Brgy. ${found.barangay}`, found.town].filter(Boolean).join(", ");
      setStatus({ kind: "info", text: `${before}Pinned in ${where}. Check the address below.` });
    } else {
      // the map has no barangay boundary here: don't fill in a guess, let them check
      setStatus({
        kind: "info",
        text: `${before}Pinned${found.town ? ` in ${found.town}` : ""}. The map can't tell the barangay here, so check the Barangay box.`,
      });
      if (nearest) setGuess({ pin, found, name: nearest });
    }
  }
  const chooseRef = useRef(choose);
  useEffect(() => {
    chooseRef.current = choose;
  });

  // Leaflet only works in the browser, so load it here and build the map once.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const L = (await import("leaflet")).default;
      if (cancelled || !mapEl.current || mapRef.current) return;

      const start = value ?? IPIL_CENTER;
      const options =
        area === "ipil"
          ? { maxBounds: L.latLngBounds([IPIL_BOUNDS.south, IPIL_BOUNDS.west], [IPIL_BOUNDS.north, IPIL_BOUNDS.east]).pad(0.1), minZoom: 11 }
          : { minZoom: 5 };
      const map = L.map(mapEl.current, options).setView([start.lat, start.lng], value ? 17 : 14);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      }).addTo(map);
      // credit for the barangay boundaries (CC BY-IGO asks for it)
      map.attributionControl.addAttribution(
        'Barangays: <a href="https://data.humdata.org/dataset/philippines-administrative-levels-0-to-3" target="_blank" rel="noopener noreferrer">PSA, NAMRIA via OCHA HDX</a>'
      );
      const icon = L.divIcon({ html: PIN_ICON_HTML, className: "", iconSize: [32, 44], iconAnchor: [16, 43] });

      placeRef.current = (pin: Pin, zoom?: number) => {
        if (!markerRef.current) {
          const marker = L.marker([pin.lat, pin.lng], { icon, draggable: true, keyboard: false, title: "Your pin" }).addTo(map);
          marker.on("dragend", () => {
            const p = marker.getLatLng();
            if (!pinAllowed(p.lat, p.lng, area)) {
              setStatus({ kind: "error", text: outsideText });
              return;
            }
            showAccuracyRef.current(null);
            chooseRef.current({ lat: p.lat, lng: p.lng });
          });
          markerRef.current = marker;
        } else {
          markerRef.current.setLatLng([pin.lat, pin.lng]);
        }
        map.setView([pin.lat, pin.lng], zoom ?? Math.max(map.getZoom(), 17));
      };

      // shaded circle = how far off the device location may be
      showAccuracyRef.current = (pin, meters) => {
        circleRef.current?.remove();
        circleRef.current = null;
        if (pin && meters && meters > 30) {
          circleRef.current = L.circle([pin.lat, pin.lng], { radius: meters, color: "#0f3540", weight: 1, fillOpacity: 0.08 }).addTo(map);
        }
      };

      map.on("click", (e) => {
        const { lat, lng } = e.latlng;
        if (!pinAllowed(lat, lng, area)) {
          setStatus({ kind: "error", text: outsideText });
          return;
        }
        showAccuracyRef.current(null);
        placeRef.current({ lat, lng }, map.getZoom());
        chooseRef.current({ lat, lng });
      });

      if (value) placeRef.current(value, 17);
      mapRef.current = map;
    })();
    return () => {
      cancelled = true;
      mapRef.current?.remove();
      mapRef.current = null;
      circleRef.current = null;
      markerRef.current = null;
    };
    // build the map once, later pins just move the marker
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function locateMe() {
    if (!("geolocation" in navigator)) {
      setStatus({ kind: "error", text: "This browser can't share your location. Search or tap the map instead." });
      return;
    }
    setLocating(true);
    setStatus({ kind: "info", text: "Finding your location..." });
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        const { latitude: lat, longitude: lng, accuracy } = pos.coords;
        if (!pinAllowed(lat, lng, area)) {
          setStatus({ kind: "error", text: "You seem to be outside Ipil right now. Search or tap the map to pin the business in Ipil." });
          return;
        }
        // a far-off reading: zoom out so the whole circle shows
        placeRef.current({ lat, lng }, accuracy > 300 ? 15 : accuracy > 100 ? 16 : 18);
        showAccuracyRef.current({ lat, lng }, accuracy);
        // laptops often guess from Wi-Fi and can be off by hundreds of meters
        const note =
          accuracy > 50
            ? `Your device is only sure within about ${Math.round(accuracy)} m (the shaded circle). Drag the pin to your exact spot.`
            : undefined;
        choose({ lat, lng }, note);
      },
      (err) => {
        setLocating(false);
        setStatus({
          kind: "error",
          text:
            err.code === err.PERMISSION_DENIED
              ? "Location access is blocked. Allow it in your browser settings, or search or tap the map instead."
              : "Your location could not be found. Search or tap the map instead.",
        });
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 }
    );
  }

  async function search(e: React.FormEvent | React.KeyboardEvent) {
    e.preventDefault();
    const q = query.trim();
    if (q.length < 3) {
      setHits([]);
      setStatus({ kind: "error", text: "Type at least 3 letters to search." });
      return;
    }
    setSearching(true);
    try {
      const params = new URLSearchParams({ q, scope: area === "ipil" ? "ipil" : "ph" });
      const res = await fetch(`/api/locations/places?${params}`);
      const json = (await res.json()) as { enabled?: boolean; suggestions?: SearchHit[] };
      if (json.enabled === false) {
        setHits([]);
        setStatus({ kind: "error", text: "Search isn't set up on this server. Tap the map or use your location instead." });
      } else {
        const found = (json.suggestions ?? []).filter((h) => typeof h.lat === "number" && typeof h.lng === "number");
        setHits(found);
        setStatus(found.length ? null : { kind: "error", text: "No place found. Try a nearby landmark, or tap the map." });
      }
    } catch {
      setStatus({ kind: "error", text: "Search failed. Check your connection, or tap the map." });
    } finally {
      setSearching(false);
    }
  }

  const statusId = `${id}-status`;
  const btn =
    "inline-flex min-h-11 items-center justify-center gap-2 rounded-md border px-4 font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--teal)] disabled:opacity-50";

  return (
    <div role="group" aria-labelledby={`${id}-label`} aria-describedby={statusId}>
      <p id={`${id}-label`} className="text-sm font-medium">
        {label} <span className="font-normal">(optional, recommended)</span>
      </p>
      <p className="mt-1 text-sm">{hint ?? "Use your location, search, or tap the map. You can drag the pin to fix it."}</p>

      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        <button type="button" onClick={locateMe} disabled={locating} className={`${btn} border-[var(--ink)] bg-[var(--ink)] text-white`}>
          <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
          </svg>
          {locating ? "Finding you..." : "Use my current location"}
        </button>
        <div className="flex flex-1 gap-2">
          <label htmlFor={`${id}-search`} className="sr-only">
            Search a place
          </label>
          <input
            id={`${id}-search`}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") search(e);
            }}
            placeholder={area === "ipil" ? "Search a street or landmark in Ipil" : "Search a place, e.g. Titay town hall"}
            className="block min-h-11 w-full min-w-0 flex-1 rounded-md border border-[var(--rule)] bg-white px-3 text-base focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--teal)]"
          />
          <button type="button" onClick={search} disabled={searching} className={`${btn} border-[var(--ink)] bg-white`}>
            {searching ? "..." : "Search"}
          </button>
        </div>
      </div>

      {hits && hits.length ? (
        <ul aria-label="Search results" className="mt-2 divide-y divide-[var(--rule)] rounded-md border border-[var(--rule)] bg-white">
          {hits.map((h) => (
            <li key={h.id}>
              <button
                type="button"
                onClick={() => {
                  const pin = { lat: h.lat!, lng: h.lng! };
                  if (!pinAllowed(pin.lat, pin.lng, area)) {
                    setStatus({ kind: "error", text: outsideText });
                    return;
                  }
                  showAccuracyRef.current(null);
                  placeRef.current(pin, 17);
                  setHits(null);
                  choose(pin);
                }}
                className="block min-h-11 w-full px-3 py-2 text-left hover:bg-[var(--glass)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--teal)]"
              >
                {h.label}
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      <div
        ref={mapEl}
        aria-label="Map. Tap to drop your pin, drag the pin to move it."
        role="application"
        className={`relative z-0 mt-3 h-72 w-full overflow-hidden rounded-lg border bg-[var(--glass)] sm:h-80 ${error ? "border-[var(--danger)]" : "border-[var(--rule)]"}`}
      />

      <div id={statusId} className="mt-2 text-sm" aria-live="polite">
        {status ? <p className={status.kind === "error" ? "font-medium text-[var(--danger)]" : ""}>{status.text}</p> : null}
        {error ? <p className="font-medium text-[var(--danger)]">{error}</p> : null}
      </div>
      {guess ? (
        <p className="mt-1 flex flex-wrap items-center gap-x-3 text-sm">
          <span>
            Nearest barangay on the map: <strong>{guess.name}</strong>
          </span>
          <button
            type="button"
            onClick={() => {
              // only the barangay, so a street they typed meanwhile stays
              onPick(guess.pin, { addressLine: null, barangay: guess.name, town: null, province: null });
              setStatus({ kind: "info", text: `Barangay set to ${guess.name}. Change it below if it's wrong.` });
              setGuess(null);
            }}
            className="min-h-11 font-medium underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-[var(--teal)]"
          >
            Use {guess.name}
          </button>
        </p>
      ) : null}
      {value ? (
        <p className="mt-1 flex flex-wrap items-center gap-x-3 text-sm">
          <span>
            Pin: <span className="tabular-nums">{formatPin(value)}</span>
          </span>
          <button
            type="button"
            onClick={() => {
              lookupId.current++; // ignore a lookup still on its way
              markerRef.current?.remove();
              markerRef.current = null;
              showAccuracyRef.current(null);
              setStatus(null);
              setGuess(null);
              onClear();
            }}
            className="min-h-11 font-medium underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-[var(--teal)]"
          >
            Remove pin
          </button>
        </p>
      ) : null}
    </div>
  );
}