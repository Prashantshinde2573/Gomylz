"use client";

import Link from "next/link";
import { FlyIcon } from "./Icons";
import { useEffect, useRef, type PointerEvent } from "react";
import styles from "./StayCarousel.module.css";

type Stay = { title: string; prompt: string; image: string };

/** Native touch scrolling, with mouse dragging and keyboard settling on the same rail. */
export function StayCarousel({ stays }: { stays: Stay[] }) {
  const section = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const interacting = useRef(false);
  const rail = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: number; x: number; y: number; scroll: number } | null>(null);
  const dragged = useRef(false);
  useEffect(() => {
    const root = section.current, viewport = stage.current, element = rail.current;
    if (!root || !viewport || !element) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const desktop = matchMedia("(min-width: 900px)");
    const cards = Array.from(element.children) as HTMLElement[];
    let frame = 0, previous = 0, target = element.scrollLeft, maximum = 0, distance = 0;
    let top = 0, height = 0;
    const clamp = (n: number) => Math.max(0, Math.min(1, n));
    const progress = () => desktop.matches
      ? clamp((window.scrollY - top) / Math.max(1, distance))
      : clamp((window.scrollY - top + innerHeight * .65) / Math.max(1, height + innerHeight * .15));
    function paint() {
      frame = 0;
      if (matchMedia("(max-width: 600px)").matches) {
        cards.forEach(card => card.style.removeProperty("transform"));
        element!.scrollLeft = 0;
        return;
      }
      if (!reduced.matches && !interacting.current) {
        const difference = target - element!.scrollLeft;
        element!.scrollLeft += Math.abs(difference) < .6 ? difference : difference * .18;
      }
      const box = element!.getBoundingClientRect();
      cards.forEach((card, index) => {
        const rect = card.getBoundingClientRect();
        const offset = Math.max(-1, Math.min(1, (rect.left + rect.width / 2 - box.width / 2) / box.width));
        const entry = reduced.matches ? 1 : clamp((innerHeight - box.top - index * 38) / 230);
        card.style.transform = reduced.matches ? "none" : `perspective(1400px) rotateY(${-offset * 9}deg) translateY(${(1 - entry) * (45 + index * 9)}px)`;
      });
      if (!reduced.matches && !interacting.current && Math.abs(target - element!.scrollLeft) > .6) frame = requestAnimationFrame(paint);
    }
    const request = () => { if (!frame) frame = requestAnimationFrame(paint); };
    function measure() {
      maximum = Math.max(0, element!.scrollWidth - element!.clientWidth);
      distance = Math.max(600, maximum * 1.3);
      root!.dataset.pinned = String(desktop.matches && !reduced.matches);
      root!.style.setProperty("--stay-distance", `${distance}px`);
      root!.style.setProperty("--stay-stage-height", `${viewport!.offsetHeight}px`);
      top = root!.getBoundingClientRect().top + window.scrollY;
      height = viewport!.offsetHeight;
      previous = progress();
      target = element!.scrollLeft;
      request();
    }
    function scroll() {
      const next = progress();
      if (interacting.current) target = element!.scrollLeft;
      interacting.current = false;
      if (!reduced.matches) target = Math.max(0, Math.min(maximum, target + (next - previous) * maximum));
      previous = next;
      request();
    }
    // Native swipe/keyboard movement remains authoritative between vertical scroll events.
    function nativeScroll() {
      if (interacting.current) { target = element!.scrollLeft; request(); }
    }
    const observer = new ResizeObserver(measure);
    observer.observe(viewport); observer.observe(element);
    measure();
    window.addEventListener("scroll", scroll, { passive: true });
    window.addEventListener("resize", measure);
    element.addEventListener("scroll", nativeScroll, { passive: true });
    reduced.addEventListener("change", measure); desktop.addEventListener("change", measure);
    return () => {
      cancelAnimationFrame(frame); observer.disconnect();
      window.removeEventListener("scroll", scroll); window.removeEventListener("resize", measure);
      element.removeEventListener("scroll", nativeScroll);
      reduced.removeEventListener("change", measure); desktop.removeEventListener("change", measure);
      cards.forEach(card => card.style.removeProperty("transform"));
    };
  }, []);
  const behaviour = () => matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" as const : "smooth" as const;
  const step = () => {
    const element = rail.current;
    return element ? (element.firstElementChild?.getBoundingClientRect().width || 0) + (parseFloat(getComputedStyle(element).gap) || 0) : 0;
  };
  function finish(event: PointerEvent<HTMLDivElement>) {
    const element = rail.current;
    if (!element || drag.current?.id !== event.pointerId) return;
    drag.current = null;
    element.classList.remove(styles.dragging);
    if (element.hasPointerCapture(event.pointerId)) element.releasePointerCapture(event.pointerId);
    if (dragged.current) element.scrollTo({ left: Math.round(element.scrollLeft / step()) * step(), behavior: behaviour() });
  }
  return <section className={`stay-edit ${styles.section}`} id="stays" ref={section} aria-labelledby="stay-title">
    <div className={styles.stage} ref={stage}>
    <div className={styles.header}>
    <div className={`section-intro ${styles.heading}`}>
      <h2 id="stay-title">Find your kind of stay.</h2>
      <p>From beachfront escapes to boutique city stays, discover places that make every journey memorable.</p>
    </div>
    <div className={styles.cta}><Link className="btn-outline" href="/chat?draft=Help%20me%20find%20a%20stay" prefetch={false}>Explore All Stays <FlyIcon/></Link></div>
    </div>
    <div className={styles.rail} ref={rail} role="region" aria-roledescription="carousel" aria-label="Stay categories. Swipe or drag to explore." tabIndex={0}
      onPointerDown={event => {
        if (matchMedia("(max-width: 600px)").matches) return;
        interacting.current = true;
        dragged.current = false;
        if (event.pointerType !== "mouse" || event.button !== 0) return;
        drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, scroll: event.currentTarget.scrollLeft };
      }}
      onPointerMove={event => {
        const initial = drag.current;
        if (!initial || initial.id !== event.pointerId) return;
        const dx = event.clientX - initial.x, dy = event.clientY - initial.y;
        if (!dragged.current && Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > 8) { drag.current = null; return; }
        if (!dragged.current && Math.abs(dx) < 6) return;
        event.preventDefault();
        dragged.current = true;
        event.currentTarget.classList.add(styles.dragging);
        if (!event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.setPointerCapture(event.pointerId);
        event.currentTarget.scrollLeft = initial.scroll - dx;
      }}
      onPointerUp={finish} onPointerCancel={finish}
      onLostPointerCapture={() => { drag.current = null; rail.current?.classList.remove(styles.dragging); }}
      onClickCapture={event => { if (dragged.current) { event.preventDefault(); event.stopPropagation(); dragged.current = false; } }}
      onDragStart={event => event.preventDefault()}
      onKeyDown={event => {
        interacting.current = true;
        const element = rail.current;
        if (!element || event.altKey || event.ctrlKey || event.metaKey) return;
        if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
          event.preventDefault();
          element.scrollBy({ left: (event.key === "ArrowRight" ? 1 : -1) * step(), behavior: behaviour() });
        } else if (event.key === "Home" || event.key === "End") {
          event.preventDefault();
          element.scrollTo({ left: event.key === "Home" ? 0 : element.scrollWidth, behavior: behaviour() });
        }
      }}>
      {stays.map(({ title, prompt, image }, index) => <Link className={styles.card} key={title} href={`/chat?draft=${encodeURIComponent(prompt)}`} prefetch={false} draggable={false} aria-label={`${title}. Plan this stay in chat.`}>
        <img src={image} alt="" width={1200} height={900} loading="lazy" decoding="async" draggable={false}/>
        <span className={styles.title}>{title}</span>
        <span className={styles.arrow} aria-hidden="true"><FlyIcon/></span>
        <span className="sr-only">Stay category {index + 1} of {stays.length}</span>
      </Link>)}
    </div>
    </div>
  </section>;
}
