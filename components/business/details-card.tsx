"use client";

import { useState } from "react";
import { DetailsForm } from "@/components/business/details-form";
import { LogoForm } from "@/components/business/logo-form";
import { BusinessLogo } from "@/components/business-logo";
import { secondaryButton } from "@/components/ui";
import { formatBarangayLabel } from "@/lib/locations";

type Details = { logoPath: string | null; tradeSlug: string | null; description: string | null; phone: string | null; barangay: string | null; address: string | null };

// What customers see about the business. The form opens only when it is needed.
export function DetailsCard({ details: d }: { details: Details }) {
  const [edit, setEdit] = useState(false);
  if (edit) {
    return (
      <div>
        <LogoForm path={d.logoPath} tradeSlug={d.tradeSlug} />
        <DetailsForm description={d.description} phone={d.phone} barangay={d.barangay} address={d.address} />
        <button type="button" onClick={() => setEdit(false)} className={`${secondaryButton} mt-3 w-full sm:w-auto`}>
          Close
        </button>
      </div>
    );
  }
  const address = [d.address, d.barangay ? formatBarangayLabel(d.barangay) : null].filter(Boolean).join(", ");
  return (
    <div>
      <div className="flex items-start gap-4">
        <BusinessLogo path={d.logoPath} tradeSlug={d.tradeSlug} className="h-16 w-16 rounded-lg border border-[var(--rule)]" />
        <div className="min-w-0">
          <p className="font-medium tabular-nums">{d.phone ?? "No phone number yet"}</p>
          <p className="[overflow-wrap:anywhere]">{address || "No address yet"}</p>
        </div>
      </div>
      <p className="mt-4 whitespace-pre-line [overflow-wrap:anywhere]">{d.description || "No description yet. Tell customers what you do and what they can expect."}</p>
      <button type="button" onClick={() => setEdit(true)} className={`${secondaryButton} mt-4`}>
        Edit details
      </button>
    </div>
  );
}