"use client";

import { secondaryButton } from "@/components/ui";

// Opens the print window. "Save as PDF" is one of the printers there.
export function PrintButton() {
  return (
    <button type="button" onClick={() => window.print()} className={secondaryButton}>
      Print or save as PDF
    </button>
  );
}