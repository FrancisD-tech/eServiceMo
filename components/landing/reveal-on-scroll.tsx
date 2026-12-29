"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useRef } from "react";

gsap.registerPlugin(useGSAP, ScrollTrigger);

// Wraps the page. Anything with the class "landing-reveal" slides up once when
// it comes into view, and "landing-press" lands like a rubber stamp.
export function RevealOnScroll({ children }: { children: React.ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.utils.toArray<HTMLElement>(".landing-reveal").forEach((el) => {
          gsap.from(el, { y: 44, autoAlpha: 0, duration: 0.8, ease: "power3.out", scrollTrigger: { trigger: el, start: "top 88%" } });
        });
        gsap.utils.toArray<HTMLElement>(".landing-press").forEach((el) => {
          gsap.from(el, { scale: 2.4, autoAlpha: 0, rotate: 10, duration: 0.45, delay: 0.25, ease: "power4.in", scrollTrigger: { trigger: el, start: "top 82%" } });
        });
      });
    },
    { scope: root }
  );
  // overflow-x-clip hides the papers that fly out, without breaking "sticky"
  return (
    <div ref={root} className="overflow-x-clip">
      {children}
    </div>
  );
}