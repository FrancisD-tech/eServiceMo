"use client";

import { useEffect } from "react";

// A link like /profile#id-verification should land on that part. The page
// loads its data first, so the browser looks for the part too early.
export function ScrollToHash() {
  useEffect(() => {
    const id = decodeURIComponent(window.location.hash.slice(1));
    if (id) document.getElementById(id)?.scrollIntoView();
  }, []);
  return null;
}