"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { EnvironmentalImage } from "./EnvironmentalImage";
import { FlyIcon } from "./Icons";
import styles from "./BookingJourney.module.css";

const PROMPT = "A long weekend in Lisbon for two, flying from London. Flights and a hotel, please.";
const COMPARE_IMAGE = "/images/journey/plan-lisbon-editorial.jpg";
const BOOK_IMAGE = "/images/journey/lakeside-luxury-editorial.jpg";
export function BookingJourney() {
  const root = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const [pinned, setPinned] = useState(false);

  useEffect(() => {
    const section = root.current!, viewport = stage.current!;
    const desktop = matchMedia("(min-width: 1024px)");
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const stories = Array.from(viewport.querySelectorAll<HTMLElement>("[data-booking-step]"));
    let frame = 0, start = 0, distance = 1, progress = 0, target = 0;
    let selected = -1;
    const clamp = (n: number) => Math.max(0, Math.min(1, n));
    const ease = (n: number) => { const p = clamp(n); return p * p * (3 - 2 * p); };
    const isPinned = () => desktop.matches && !motion.matches;
    function draw() {
      frame = 0;
      if (isPinned()) {
        progress += (target - progress) * .18;
        if (Math.abs(target - progress) < .0002) progress = target;
        const wipe = ease((progress - .32) / .34);
        section.style.setProperty("--booking-wipe", `${(1 - wipe) * 100}%`);
        section.style.setProperty("--booking-backdrop", String(ease((progress - .3) / .35)));
        section.style.setProperty("--booking-rule", String(.45 + progress * .55));
        stories.forEach((story, index) => {
          story.querySelectorAll<HTMLElement>("[data-reveal]").forEach((line, lineIndex) => {
            const amount = index === 0 ? 1 - ease((progress - .24 - lineIndex * .012) / .15) : ease((progress - .48 - lineIndex * .018) / .18);
            line.style.opacity = String(amount);
            line.style.transform = `translate3d(0,${(1 - amount) * (index === 0 ? -110 : 110)}%,0)`;
          });
        });
        const next = progress > .47 ? 1 : 0;
        if (next !== selected) { selected = next; setActive(next); }
        if (progress !== target) frame = requestAnimationFrame(draw);
      }
    }
    function scroll() {
      target = clamp((window.scrollY - start) / distance);
      if (!frame) frame = requestAnimationFrame(draw);
    }
    function measure() {
      const pin = isPinned();
      section.dataset.pinned = String(pin);
      setPinned(pin);
      start = section.getBoundingClientRect().top + window.scrollY;
      distance = Math.max(1, section.offsetHeight - viewport.offsetHeight);
      target = clamp((window.scrollY - start) / distance); progress = target;
      if (!pin) {
        section.style.removeProperty("--booking-wipe");
        section.style.removeProperty("--booking-backdrop");
        stories.forEach(story => story.querySelectorAll<HTMLElement>("[data-reveal]").forEach(line => { line.style.removeProperty("opacity"); line.style.removeProperty("transform"); }));
      }
      scroll();
    }
    const resize = new ResizeObserver(measure); resize.observe(viewport);
    const reveal = new IntersectionObserver(entries => {
      entries.forEach(entry => { if (entry.isIntersecting) { (entry.target as HTMLElement).dataset.entered = "true"; reveal.unobserve(entry.target); } });
    }, { threshold: .12 });
    stories.forEach(story => reveal.observe(story));
    measure();
    window.addEventListener("scroll", scroll, { passive: true });
    window.addEventListener("resize", measure);
    desktop.addEventListener("change", measure); motion.addEventListener("change", measure);
    return () => {
      cancelAnimationFrame(frame); resize.disconnect(); reveal.disconnect();
      window.removeEventListener("scroll", scroll); window.removeEventListener("resize", measure);
      desktop.removeEventListener("change", measure); motion.removeEventListener("change", measure);
    };
  }, []);

  return <section ref={root} className={styles.section} id="demo" aria-labelledby="walkthrough-title">
    <div className={styles.stage} ref={stage}>
      <div className={styles.backdrop} aria-hidden="true"><img src={COMPARE_IMAGE} alt="" loading="lazy"/><img src={BOOK_IMAGE} alt="" loading="lazy"/></div>
      <header className={styles.header}>
        <h2 id="walkthrough-title">From an idea to options you can compare.</h2>
      </header>
      <div className={styles.stories}>
        <span className={styles.rule} aria-hidden="true"/>
        <article className={styles.story} data-booking-step="1" aria-label="Step 1: Describe and compare" inert={pinned && active !== 0}>
          <div className={styles.copy}>
            <div className={styles.mask}><h3 data-reveal>Describe your trip &amp;<br/>compare your options</h3></div>
            <div className={styles.mask}><p className={styles.description} data-reveal>Tell Mylz where you want to go and what matters to you. Compare flights and stays that fit your trip.</p></div>
            <div className={styles.mask}><div className={styles.action} data-reveal><Link className="btn-outline on-dark" href={`/chat?draft=${encodeURIComponent(PROMPT)}`}>Tell Mylz your next idea <FlyIcon/></Link></div></div>
          </div>
          <div className={styles.media}><EnvironmentalImage src={COMPARE_IMAGE} alt="Travellers planning their trip at a Lisbon café" scene="cafe" active={!pinned || active === 0}/></div>
        </article>
        <article className={styles.story} data-booking-step="2" aria-label="Step 2: Pick and book" inert={pinned && active !== 1}>
          <div className={styles.copy}>
            <div className={styles.mask}><h3 data-reveal>Pick the option that fits &amp;<br/>book with MylzAI</h3></div>
            <div className={styles.mask}><p className={styles.description} data-reveal>Choose the flights and stay that feel right, then book your journey with MylzAI.</p></div>
            <div className={styles.mask}><div className={styles.action} data-reveal><Link className="btn-outline on-dark" href={`/chat?q=${encodeURIComponent(PROMPT)}`}>Book with MylzAI <FlyIcon/></Link></div></div>
          </div>
          <div className={`${styles.media} ${styles.film}`}><EnvironmentalImage src={BOOK_IMAGE} alt="An elegant lakeside hotel terrace with breakfast and mountain views" scene="terrace" active={!pinned || active === 1}/></div>
        </article>
      </div>
    </div>
  </section>;
}
