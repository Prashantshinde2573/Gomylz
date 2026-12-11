"use client";

import { useEffect } from "react";

export function AirlineMotion() {
  useEffect(() => {
    const root = document.getElementById("airline-main");
    if (!root) return;

    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const reveals = root.querySelectorAll<HTMLElement>("[data-air-reveal]");
    const observer = new IntersectionObserver(entries => {
      entries.forEach(({ isIntersecting, target }) => {
        if (!isIntersecting) return;
        target.setAttribute("data-air-visible", "true");
        observer.unobserve(target);
      });
    }, { threshold: .08 });

    const preference = () => {
      reveals.forEach(element => {
        if (reduced.matches) element.setAttribute("data-air-visible", "true");
        else if (!element.hasAttribute("data-air-visible")) {
          element.setAttribute("data-air-ready", "true");
          observer.observe(element);
        }
      });
    };
    preference();
    reduced.addEventListener("change", preference);

    return () => {
      observer.disconnect();
      reduced.removeEventListener("change", preference);
    };
  }, []);

  return null;
}
