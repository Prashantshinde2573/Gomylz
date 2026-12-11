"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { clampProgress, smoothProgress } from "@/lib/hero-scroll";
import styles from "./LoyaltyStory.module.css";

const tiles = [
  { name: "business", from: [47, 17, .72], to: [15, 20, 1.03] },
  { name: "cabin", from: [53, 30, .76], to: [85, 20, 1.08] },
  { name: "terminal", from: [46, 43, .85], to: [9, 54, .84] },
  { name: "couple", from: [54, 56, .83], to: [91, 55, .87] },
  { name: "coast", from: [47, 69, .74], to: [23, 81, 1] },
  { name: "terrace", from: [53, 82, .68], to: [77, 81, .91] },
] as const;

const textPhases = [
  ["eyebrow", .53, .10],
  ["first", .63, .10],
  ["second", .73, .10],
  ["body", .83, .11],
] as const;

const phase = (progress: number, start: number, duration: number) =>
  smoothProgress(clampProgress((progress - start) / duration));

export function LoyaltyStory() {
  const root = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const section = root.current;
    const viewport = stage.current;
    if (!section || !viewport) return;

    gsap.registerPlugin(ScrollTrigger);
    const media = gsap.matchMedia();
    const images = viewport.querySelectorAll<HTMLElement>("[data-loyalty-tile]");

    media.add("(min-width: 700px) and (min-height: 540px) and (prefers-reduced-motion: no-preference)", () => {
      section.setAttribute("data-pinned", "");
      const playhead = { progress: 0 };
      const paint = () => {
        const { progress } = playhead;
        images.forEach((image, index) => {
          const { from, to } = tiles[index];
          const move = phase(progress, index * .026, .51);
          const x = from[0] + (to[0] - from[0]) * move;
          const y = from[1] + (to[1] - from[1]) * move;
          const scale = from[2] + (to[2] - from[2]) * move;
          image.style.setProperty("--tile-x", `${x}%`);
          image.style.setProperty("--tile-y", `${y}%`);
          image.style.setProperty("--tile-scale", String(scale));
        });
        textPhases.forEach(([name, begin, duration]) => {
          const reveal = phase(progress, begin, duration);
          viewport.style.setProperty(`--${name}-opacity`, String(reveal));
          viewport.style.setProperty(`--${name}-shift`, `${(1 - reveal) * 105}%`);
        });
      };

      paint();
      gsap.timeline({
        scrollTrigger: {
          trigger: section,
          start: "top top",
          end: () => `+=${section.offsetHeight - viewport.offsetHeight}`,
          pin: viewport,
          pinSpacing: false,
          scrub: true,
        },
      }).to(playhead, { progress: 1, duration: 1, ease: "none", onUpdate: paint });

      return () => {
        section.removeAttribute("data-pinned");
      };
    });

    return () => media.revert();
  }, []);

  return (
    <section id="airline-loyalty" ref={root} className={styles.story} aria-labelledby="loyalty-title">
      <div className={styles.stage} ref={stage}>
        <div className={styles.mosaic} aria-hidden="true">
          {tiles.map(({ name }) => (
            <div className={styles.tile} key={name} data-loyalty-tile>
              <img src={`/images/airlines/loyalty/${name}.webp`} alt="" width={480} height={480} decoding="async" loading="lazy"/>
            </div>
          ))}
        </div>
        <header className={styles.copy} data-air-reveal>
          <div className={styles.mask}><span className={styles.eyebrow}>Loyalty reimagined</span></div>
          <h2 id="loyalty-title">
            <span className={styles.mask}><span className={styles.first}>From air miles to a</span></span>{" "}
            <span className={styles.mask}><span className={styles.second}>customer operating system.<sup>™</sup></span></span>
          </h2>
          <p className={styles.description}>Your loyalty programme can be worth more than the airline itself. Mylz turns it into a lifestyle: members earn on everyday spend, and the seat becomes one product in a portfolio AI tailors to each member.</p>
        </header>
      </div>
    </section>
  );
}
