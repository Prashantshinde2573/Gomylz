"use client";

import Link from "next/link";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { DESTINATION_PHOTOS } from "@/lib/assets";
import { toISO } from "@/lib/dates";
import { type Idea, trendingTrips } from "@/lib/demo";
import { useCurrency } from "./CurrencyProvider";
import { FlyIcon } from "./Icons";
import styles from "./Trending.module.css";

export function Trending({ initial, booking }: { initial: Idea[]; booking: ReactNode }) {
  const { format, home } = useCurrency();
  const [trips, setTrips] = useState(initial);
  const root = useRef<HTMLElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const gallery = useRef<HTMLDivElement>(null);
  const windowPanel = useRef<HTMLDivElement>(null);
  const bookingLayer = useRef<HTMLDivElement>(null);
  const [immersed, setImmersed] = useState(false);
  useEffect(() => { setTrips(trendingTrips(home, toISO(new Date()))); }, [home]);

  useEffect(() => {
    const section = root.current!, viewport = stage.current!, grid = gallery.current!, panel = windowPanel.current!;
    const cards = Array.from(bookingLayer.current!.querySelectorAll<HTMLElement>(".booking-card"));
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0, current = 0, target = 0, start = 0, distance = 1;
    let width = 0, height = 0, base = { x: 0, y: 0, w: 0, h: 0 }, previousImmersed = false;
    const clamp = (n: number) => Math.max(0, Math.min(1, n));
    const mix = (a: number, b: number, p: number) => a + (b - a) * p;
    function draw() {
      frame = 0;
      if (motion.matches) return;
      current += (target - current) * .16;
      if (Math.abs(target - current) < .0002) current = target;
      const journey = clamp(current / .56);
      const t = clamp((journey - .25) / .65);
      const zoom = t * t * (3 - 2 * t);
      const opening = clamp(journey / .22);
      const cabin = clamp(zoom * 2.5);
      const fit = Math.min(base.h * .9, base.w / .857 * .9);
      const camera = 1 / (1 - zoom * .97);
      const rigH = fit * camera;
      const rigW = rigH * 1161 / 1355;
      const cx = width / 2, cy = height / 2;
      const apertureW = rigW * .70, apertureH = rigH * .72;
      const top = Math.max(0, cy - apertureH / 2), bottom = Math.max(0, height - cy - apertureH / 2);
      const left = Math.max(0, cx - apertureW / 2), right = Math.max(0, width - cx - apertureW / 2);
      section.style.setProperty("--sky-clip", `inset(${top}px ${right}px ${bottom}px ${left}px round ${apertureW*.42*(1-clamp((zoom-.85)/.12))}px / ${apertureH*.30*(1-clamp((zoom-.85)/.12))}px)`);
      section.style.setProperty("--shade-open", `${-opening * 108}%`);
      section.style.setProperty("--frame-opacity", String(1 - clamp((zoom - .92) / .08)));
      section.style.setProperty("--cabin-opacity", String(1 - clamp((zoom - .75) / .2)));
      section.style.setProperty("--window-height", `${rigH}px`);
      section.style.setProperty("--aperture-width", `${apertureW}px`);
      section.style.setProperty("--aperture-height", `${apertureH}px`);
      panel.style.left = `${mix(base.x, 0, cabin)}px`;
      panel.style.top = `${mix(base.y, 0, cabin)}px`;
      panel.style.width = `${mix(base.w, width, cabin)}px`;
      panel.style.height = `${mix(base.h, height, cabin)}px`;
      panel.style.borderRadius = `${mix(14, 0, zoom)}px`;

      section.style.setProperty("--gallery-scale", String(1 + zoom * 2.3));
      section.style.setProperty("--gallery-opacity", String(1 - clamp(zoom * 1.5)));
      section.style.setProperty("--intro-opacity", String(1 - clamp(t * 4)));
      section.style.setProperty("--cloud-far-x", `${-current * 34}%`);
      section.style.setProperty("--cloud-near-x", `${-current * 62}%`);
      section.style.setProperty("--cloud-near-y", `${current * 8}%`);
      const logo = clamp((current - .21) / .08) * (1 - clamp((current - .48) / .09));
      section.style.setProperty("--logo-reveal", String(logo));
      section.style.setProperty("--logo-size", `${Math.min(apertureW * .55, width * .38, mix(80, 300, zoom))}px`);
      section.style.setProperty("--booking-heading", String(clamp((current - .57) / .07)));
      cards.forEach((card, i) => {
        const enter = clamp((current - (.64 + i * .105)) / .075);
        const leave = width < 700 && i < 2 ? clamp((current - (.728 + i * .105)) / .015) : 0;
        card.style.setProperty("--card-reveal", String(enter));
        card.style.setProperty("--card-leave", String(leave));
        card.inert = enter < .9 || leave > .1;
      });
      const hide = current > .38;
      if (hide !== previousImmersed) { previousImmersed = hide; setImmersed(hide); }
      if (current !== target) frame = requestAnimationFrame(draw);
    }
    function scroll() {
      target = clamp((scrollY - start) / distance);
      if (!frame) frame = requestAnimationFrame(draw);
    }
    function measure() {
      section.dataset.motion = String(!motion.matches);
      width = viewport.clientWidth; height = viewport.clientHeight;
      const gap = width < 600 ? 10 : 20;
      const gutter = parseFloat(getComputedStyle(grid).paddingLeft);
      const gridTop = grid.offsetTop;
      const gridHeight = grid.clientHeight;
      const cellWidth = (width - gutter * 2 - gap * 2) / 3;
      const cellHeight = (gridHeight - gap * 2) / 3;
      base = { x: gutter + cellWidth + gap, y: gridTop + cellHeight + gap, w: cellWidth, h: cellHeight };
      start = track.current!.getBoundingClientRect().top + scrollY;
      distance = Math.max(1, track.current!.offsetHeight - height);
      current = target = clamp((scrollY - start) / distance);
      if (motion.matches) {
        setImmersed(false); panel.removeAttribute("style");
        cards.forEach(card => { card.inert = false; card.removeAttribute("style"); });
      }
      scroll();
    }
    const resize = new ResizeObserver(measure); resize.observe(viewport);
    const visibility = new IntersectionObserver(([entry]) => { section.dataset.running = String(entry.isIntersecting); });
    visibility.observe(viewport);
    function navigateToBooking() {
      if (location.hash === "#fee" && !motion.matches) window.scrollTo({ top: start + distance * .95, behavior: "instant" });
    }
    measure();
    navigateToBooking();
    window.addEventListener("hashchange", navigateToBooking);
    window.addEventListener("scroll", scroll, { passive: true }); window.addEventListener("resize", measure);
    motion.addEventListener("change", measure);
    return () => { cancelAnimationFrame(frame); resize.disconnect(); visibility.disconnect(); window.removeEventListener("hashchange", navigateToBooking); window.removeEventListener("scroll", scroll); window.removeEventListener("resize", measure); motion.removeEventListener("change", measure); };
  }, []);

  const destinations = trips.map(t => ({ code: t.code, city: t.city, country: t.country, href: `/chat?q=${encodeURIComponent(t.prompt)}`, fare: `from ${format(t.fromGBP)} return` }));
  for (const extra of [{code:"TYO",city:"Tokyo",country:"Japan"},{code:"BCN",city:"Barcelona",country:"Spain"},{code:"LIS",city:"Lisbon",country:"Portugal"}]) {
    if (destinations.length < 8 && !destinations.some(d => d.code === extra.code)) destinations.push({...extra, href:`/chat?draft=${encodeURIComponent(`Help me plan a trip to ${extra.city}, ${extra.country}`)}`,fare:"Discover this destination"});
  }

  return <section className={styles.section} ref={root} id="trending" data-scroll-journey aria-labelledby="dest-title">
    <header className={styles.heading}><h2 id="dest-title">Trending Around the World</h2><p>Explore destinations everyone is talking about.</p></header>
    <div className={styles.track} ref={track}><div className={styles.stage} ref={stage}>
      <div className={styles.gallery} ref={gallery} inert={immersed} aria-label="Worldwide destinations">
        {destinations.map((d,i) => <Link key={d.code} className={styles.destination} data-position={i} href={d.href} prefetch={false}>
          <img src={DESTINATION_PHOTOS[d.code]} alt={d.city} loading="lazy"/>
          <span className={styles.caption}><small>{d.country}</small><strong>{d.city}</strong><span>{d.fare}</span></span><span className={styles.plane}><FlyIcon/></span>
        </Link>)}
      </div>
      <div className={styles.windowPanel} ref={windowPanel} aria-hidden="true"/>
      <div className={styles.sky} role="img" aria-label="Moving clouds seen through an opening airplane window">
        <div className={styles.cloudTrack}>{[0,1,2,3].map(i => <img key={i} src="/images/trending/cloudscape-light.jpg" alt=""/>)}</div>
        <div className={styles.nearCloudTrack}>{[0,1,2,3].map(i => <img key={i} src="/images/trending/cloudscape-light.jpg" alt=""/>)}</div>
        <div className={styles.flightLogo}><img src="/images/mylz-wordmark.svg" alt="Mylz"/></div>
        <div className={styles.shadeMask}><div className={styles.shade}><span/></div></div>
      </div>
      <div className={styles.windowRig} aria-hidden="true"><div className={styles.frame}/></div>
      <span className={styles.scrollHint}>Scroll to take flight <FlyIcon/></span>
      <div className={styles.bookingLayer} ref={bookingLayer}>{booking}</div>
    </div>
    </div>
  </section>;
}
