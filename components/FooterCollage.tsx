"use client";

import { useEffect, useRef, type ReactNode } from "react";
import styles from "./FooterCollage.module.css";

const columns = [
  ["lisbon", "barcelona"],
  ["bali", "dubai"],
  ["rome", "istanbul"],
  ["tokyo", "lisbon"],
  ["new-york", "bali"],
  ["istanbul", "rome"],
  ["barcelona", "tokyo"],
];
// Matching speeds for mirrored pairs preserve the triangular silhouette.
const speeds = [180, 280, 370, 440, 370, 280, 180];

/** A finite scroll-linked collage: no autoplay, pinning, clones or loop resets. */
export function FooterCollage({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = root.current;
    if (!element) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const tracks = Array.from(element.querySelectorAll<HTMLElement>("[data-column]"));
    let frame = 0;
    let visible = false;
    let previousProgress = -1;
    // Read actual rendered geometry on each visible frame. This follows Lenis,
    // native touch scrolling and layout changes without relying on scroll events.
    function paint() {
      frame = 0;
      if (!visible) return;
      const rect = element!.getBoundingClientRect();
      const progress = Math.max(0, Math.min(1, (innerHeight - rect.top) / (innerHeight + rect.height)));
      if (Math.abs(progress - previousProgress) > .00001) {
        const mobile = element!.clientWidth < 700;
        tracks.forEach((track, index) => {
          const distance = speeds[index] * (mobile ? .6 : 1);
          track.style.transform = reduced.matches ? "none" : `translate3d(0,${(-progress * distance).toFixed(3)}px,0)`;
        });
        previousProgress = progress;
      }
      if (!reduced.matches) frame = requestAnimationFrame(paint);
    }
    function sync() {
      cancelAnimationFrame(frame);
      frame = 0;
      previousProgress = -1;
      if (visible) paint();
    }
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    }, { rootMargin: "100px" });
    observer.observe(element);
    reduced.addEventListener("change", sync);
    return () => {
      visible = false;
      observer.disconnect(); cancelAnimationFrame(frame);
      reduced.removeEventListener("change", sync);
      tracks.forEach(track => track.style.removeProperty("transform"));
    };
  }, []);
  return <section className={`${styles.section} footer-journey`} aria-labelledby="start-title">
    <div className={styles.intro}>{children}</div>
    <div ref={root} className={styles.collage} aria-hidden="true">
    <div className={styles.columns}>
      {columns.map((images, index) => <div className={styles.column} key={index}>
        <div className={styles.track} data-column={index}>
          {images.map((image, row) => <img key={`${image}-${row}`} src={`/images/trending/destinations/${image}.jpg`} alt="" loading="lazy" decoding="async" width="800" height="1100" />)}
        </div>
      </div>)}
    </div>
  </div></section>;
}
