"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { HeroMedia } from "./HeroMedia";

const clamp = (value: number) => Math.max(0, Math.min(1, value));
const smooth = (value: number) => value * value * (3 - 2 * value);

/** A single pinned hero viewport; only its video filter and foreground layers animate. */
export function HeroExperience({ children, stats }: { children: ReactNode; stats: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const hero = useRef<HTMLElement>(null);
  const original = useRef<HTMLDivElement>(null);
  const story = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const container = root.current, viewport = hero.current, content = original.current, overlay = story.current;
    if (!container || !viewport || !content || !overlay) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const groups = Array.from(container.querySelectorAll<HTMLElement>(".journey-stat-group"));
    const counters = groups.map(group => ({
      node: group.querySelector<HTMLElement>("[data-count-target]"),
      started: null as number | null,
      complete: false,
    }));
    let frame = 0, counterFrame = 0, start = 0, height = 1, headingCenter = 0;
    const finishCounters = () => counters.forEach(counter => {
      if (counter.node) counter.node.textContent = counter.node.dataset.countFinal || "";
      counter.complete = true;
    });
    const tick = (now: number) => {
      counterFrame = 0;
      let active = false;
      counters.forEach(counter => {
        if (!counter.node || counter.started === null || counter.complete) return;
        const node = counter.node;
        const t = clamp((now - counter.started) / 1850);
        const eased = 1 - (1 - t) ** 3;
        const decimals = Number(node.dataset.countDecimals || 0);
        const value = Number(node.dataset.countTarget) * eased / Number(node.dataset.countScale || 1);
        const formatted = decimals ? value.toFixed(decimals).replace(/\.?0+$/, "") : String(Math.round(value));
        node.textContent = t === 1 ? node.dataset.countFinal || "" : `${formatted}${node.dataset.countSuffix || ""}`;
        counter.complete = t === 1;
        if (!counter.complete) active = true;
      });
      if (active) counterFrame = requestAnimationFrame(tick);
    };
    if (!reduced.matches) counters.forEach(({ node }) => {
      if (node) node.textContent = `0${node.dataset.countSuffix || ""}`;
    });
    const draw = () => {
      frame = 0;
      const progress = clamp((scrollY - start) / height);
      const mobile = innerWidth <= 600;
      const blur = reduced.matches ? 0 : smooth(clamp((progress - .03) / .49));
      container.style.setProperty("--hero-scroll-blur", `${blur * (mobile ? 10 : 18)}px`);
      container.style.setProperty("--hero-scroll-dim", String(blur * .62));
      container.style.setProperty("--hero-copy-opacity", String(reduced.matches ? 1 : 1 - smooth(clamp((progress - .03) / .25))));
      if (reduced.matches) { cancelAnimationFrame(counterFrame); finishCounters(); }
      const heading = reduced.matches ? 1 : smooth(clamp((progress - .3) / .24));
      container.style.setProperty("--stats-heading-opacity", String(heading));
      container.style.setProperty("--stats-heading-y", `${(1 - heading) * 26}px`);
      container.style.setProperty("--stats-heading-center-y", `${reduced.matches ? 0 : headingCenter * (1 - smooth(clamp((progress - .54) / .18)))}px`);
      groups.forEach((group, index) => {
        const bounds = group.getBoundingClientRect();
        const reveal = reduced.matches ? 1 : smooth(clamp((progress - .58 - index * .11) / .12));
        group.style.setProperty("--stat-reveal", String(reveal));
        group.style.setProperty("--stat-y", `${(1 - reveal) * 22}px`);
        const counter = counters[index];
        if (counter.node && reveal > .4 && bounds.top < innerHeight && bounds.bottom > 0 && counter.started === null && !counter.complete) {
          counter.started = Math.max(performance.now(), (counters[index - 1]?.started ?? 0) + 280);
          if (!counterFrame) counterFrame = requestAnimationFrame(tick);
        }
      });
      content.inert = !reduced.matches && progress > .28;
      overlay.setAttribute("aria-hidden", String(!reduced.matches && heading < .01));
      container.dataset.heroPhase = !reduced.matches && progress > .28 && scrollY <= start + height ? "story" : "search";
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(draw); };
    const measure = () => {
      start = container.getBoundingClientRect().top + scrollY;
      height = Math.max(1, container.offsetHeight - viewport.offsetHeight);
      const grid = container.querySelector<HTMLElement>(".journey-stats-grid");
      headingCenter = grid ? (grid.offsetHeight + parseFloat(getComputedStyle(grid).marginTop)) / 2 : 0;
      schedule();
    };
    const observer = new ResizeObserver(measure);
    observer.observe(viewport); observer.observe(container);
    measure();
    addEventListener("scroll", schedule, { passive: true });
    addEventListener("resize", measure);
    addEventListener("pageshow", measure);
    reduced.addEventListener("change", measure);
    return () => {
      cancelAnimationFrame(frame); cancelAnimationFrame(counterFrame); observer.disconnect();
      removeEventListener("scroll", schedule); removeEventListener("resize", measure);
      removeEventListener("pageshow", measure); reduced.removeEventListener("change", measure);
      content.inert = false;
    };
  }, []);

  return <div className="hero-stats-experience" ref={root}>
    <section className="hero hero-stats-pinned" ref={hero} aria-label="Plan and book with Mylz">
      <HeroMedia />
      <div className="hero-original-content" ref={original}>{children}</div>
      <div className="journey-stats" ref={story} aria-hidden="true">
        <div className="journey-stats-content">
          <h2 id="journey-stats-heading">Flights, stays and unforgettable experiences. All in one conversation.</h2>
          {stats}
        </div>
      </div>
    </section>
  </div>;
}
