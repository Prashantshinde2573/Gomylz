"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { HeroMedia } from "./HeroMedia";
import { HOMEPAGE_HERO_POSTER } from "@/lib/assets";

const IMAGES = [
  { file: "japan", alt: "Kyoto streets at dusk", position: "upper", drift: 36 },
  { file: "italy", alt: "Colourful villages on the Italian coast", position: "left", drift: -24 },
  { file: "santorini", alt: "Whitewashed Santorini overlooking the sea", position: "right", drift: 28 },
  { file: "lake", alt: "A wooden boat on an alpine lake", position: "lower-left", drift: -32 },
  { file: "bali", alt: "A tropical escape in Bali", position: "lower-center", drift: 22 },
  { file: "iceland", alt: "Dramatic Icelandic scenery", position: "lower-right", drift: -18 },
];
const clamp = (value: number) => Math.max(0, Math.min(1, value));
const smooth = (value: number) => value * value * (3 - 2 * value);

/** The media never moves between parents: one video persists from hero to collage. */
export function HeroExperience({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const media = useRef<HTMLDivElement>(null);
  const target = useRef<HTMLDivElement>(null);
  const copy = useRef<HTMLDivElement>(null);
  const gallery = useRef<HTMLElement>(null);

  useEffect(() => {
    const container = root.current, scene = stage.current, frame = media.current;
    const slot = target.current, hero = copy.current, collage = gallery.current;
    if (!container || !scene || !frame || !slot || !hero || !collage) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let animation = 0, resizeFrame = 0;
    let metrics = { start: 0, range: 1, width: 0, height: 0, x: 0, y: 0, w: 0, h: 0 };
    let hidden = false;
    const tiles = Array.from(collage.querySelectorAll<HTMLElement>(".hero-gallery-image"));

    function draw() {
      animation = 0;
      if (reduced.matches) {
        container!.style.setProperty("--gallery-enter", "1");
        hero!.style.opacity = "1";
        hero!.style.transform = "none";
        hero!.inert = false;
        hero!.removeAttribute("aria-hidden");
        collage!.removeAttribute("aria-hidden");
        tiles.forEach(tile => { tile.style.transform = "none"; });
        hidden = false;
        return;
      }
      const progress = clamp((window.scrollY - metrics.start) / metrics.range);
      const ease = smooth(progress);
      const enter = smooth(clamp((progress - .15) / .65));
      const opacity = 1 - smooth(clamp(progress / .42));
      frame!.style.width = `${metrics.width + (metrics.w - metrics.width) * ease}px`;
      frame!.style.height = `${metrics.height + (metrics.h - metrics.height) * ease}px`;
      frame!.style.transform = `translate3d(${metrics.x * ease}px,${metrics.y * ease}px,0)`;
      container!.style.setProperty("--gallery-enter", `${enter}`);
      container!.style.setProperty("--hero-veil", `${1 - smooth(clamp(progress / .65))}`);
      container!.dataset.progress = progress.toFixed(3);
      hero!.style.opacity = `${opacity}`;
      hero!.style.transform = `translate3d(0,${-60 * ease}px,0)`;
      if (hidden !== (opacity < .02)) {
        hidden = opacity < .02;
        hero!.inert = hidden;
        if (hidden) hero!.setAttribute("aria-hidden", "true");
        else hero!.removeAttribute("aria-hidden");
      }
      if (enter < .05) collage!.setAttribute("aria-hidden", "true");
      else collage!.removeAttribute("aria-hidden");
      tiles.forEach((tile, index) => {
        tile.style.transform = `translate3d(0,${IMAGES[index].drift * (1 - enter)}px,0)`;
      });
    }
    function schedule() { if (!animation) animation = requestAnimationFrame(draw); }
    function measure() {
      resizeFrame = 0;
      const bounds = scene!.getBoundingClientRect(), destination = slot!.getBoundingClientRect();
      metrics = {
        start: container!.getBoundingClientRect().top + window.scrollY,
        range: Math.max(1, (container!.offsetHeight - scene!.offsetHeight) * .8),
        width: bounds.width, height: bounds.height,
        x: destination.left - bounds.left, y: destination.top - bounds.top,
        w: destination.width, h: destination.height,
      };
      draw();
    }
    function resize() { if (!resizeFrame) resizeFrame = requestAnimationFrame(measure); }
    const observer = new ResizeObserver(resize);
    observer.observe(scene); observer.observe(slot);
    measure();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", resize);
    window.addEventListener("pageshow", resize);
    reduced.addEventListener("change", resize);
    return () => {
      cancelAnimationFrame(animation); cancelAnimationFrame(resizeFrame); observer.disconnect();
      window.removeEventListener("scroll", schedule); window.removeEventListener("resize", resize);
      window.removeEventListener("pageshow", resize); reduced.removeEventListener("change", resize);
    };
  }, []);

  return <div className="hero-experience" ref={root}>
    <div className="hero-experience-stage" ref={stage}>
      <section className="hero-destination-gallery" ref={gallery} aria-label="Travel inspiration gallery">
        <div className="hero-gallery-canvas">
          {IMAGES.map(({ file, alt, position }) => <figure key={file} className={`hero-gallery-image gallery-${position}`}>
            <img src={`/images/instagram/${file}.webp`} alt={alt} width={1400} height={1000} loading="eager" decoding="async" />
          </figure>)}
          <div className="hero-gallery-video-slot" ref={target} aria-hidden="true"><img className="hero-gallery-still" src={HOMEPAGE_HERO_POSTER} alt="" loading="lazy" /></div>
        </div>
      </section>
      <div className="hero-shared-media" ref={media}><HeroMedia /></div>
      <div className="hero-experience-copy" ref={copy}>{children}</div>
    </div>
  </div>;
}
