"use client";

import Lenis from "lenis";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

/** Provides subtle, site-wide smooth wheel and anchor scrolling via Lenis. */
export function SmoothScroll() {
  const pathname = usePathname();
  const lenisRef = useRef<Lenis | null>(null);

  useEffect(() => {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let lenis: Lenis | null = null;

    const mount = () => {
      if (reducedMotion.matches || lenis) return;
      lenis = new Lenis({
        lerp: 0.075,
        smoothWheel: true,
        wheelMultiplier: 0.95,
        autoRaf: true,
        anchors: true,
        allowNestedScroll: true,
        stopInertiaOnNavigate: true,
        prevent: (node) => Boolean(node.closest("dialog[open], [aria-modal='true']")),
      });
      lenisRef.current = lenis;
    };

    const unmount = () => {
      lenis?.destroy();
      lenis = null;
      lenisRef.current = null;
    };

    const handleMotionChange = () => {
      if (reducedMotion.matches) unmount();
      else mount();
    };

    mount();
    reducedMotion.addEventListener("change", handleMotionChange);

    return () => {
      reducedMotion.removeEventListener("change", handleMotionChange);
      unmount();
    };
  }, []);

  useEffect(() => {
    const lenis = lenisRef.current;
    if (!lenis) return;
    const frame = requestAnimationFrame(() => lenis.resize());
    return () => cancelAnimationFrame(frame);
  }, [pathname]);

  return null;
}
