"use client";

import { useEffect, useRef } from "react";
import { BACKERS } from "@/lib/assets";

/** Each partner is rendered once; offscreen marks wrap around the mobile rail. */
export function BackerCarousel() {
  const rail = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = rail.current;
    if (!root) return;
    const mobile = matchMedia("(max-width:600px)");
    const reduced = matchMedia("(prefers-reduced-motion:reduce)");
    const logos = Array.from(root.querySelectorAll<HTMLElement>("li"));
    let frame = 0, previous = 0, distance = 0, visible = false;
    function paint(now: number) {
      frame = 0;
      if (!mobile.matches || reduced.matches || !visible) { previous = 0; return; }
      const slot = Math.max(180, (root!.clientWidth + 1) / 3);
      const length = logos.length * slot;
      if (previous) distance = (distance + Math.min(now - previous, 64) * .025) % length;
      previous = now;
      logos.forEach((logo, index) => {
        const x = ((index * slot - distance + slot) % length + length) % length - slot;
        logo.style.setProperty("--backer-x", `${x}px`);
        logo.style.setProperty("--backer-width", `${slot}px`);
      });
      frame = requestAnimationFrame(paint);
    }
    function sync() {
      cancelAnimationFrame(frame); previous = 0;
      logos.forEach(logo => { logo.style.removeProperty("--backer-x"); logo.style.removeProperty("--backer-width"); });
      frame = requestAnimationFrame(paint);
    }
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); });
    observer.observe(root);
    mobile.addEventListener("change", sync); reduced.addEventListener("change", sync);
    return () => { observer.disconnect(); cancelAnimationFrame(frame); mobile.removeEventListener("change", sync); reduced.removeEventListener("change", sync); };
  }, []);
  return <div className="backer-carousel" ref={rail}><div className="backer-track"><ul aria-label="Accreditation and backers">
    {BACKERS.map(backer => <li key={backer.name}><img src={backer.src} alt={backer.name} style={{ height: backer.height * 1.25 }} loading="lazy" /></li>)}
  </ul></div></div>;
}
