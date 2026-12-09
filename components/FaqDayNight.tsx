"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDownIcon, ChevronUpIcon } from "./Icons";

const clamp = (n: number, min = 0, max = 100) => Math.max(min, Math.min(max, n));

/** Scroll-driven & draggable day-to-night Eiffel Tower reveal for the FAQ media slot. */
export function FaqDayNight() {
  const containerRef = useRef<HTMLDivElement>(null);
  // Split percentage (0 = 100% night, 100 = 100% day). Start near bottom so daytime leads with bar visible.
  const [split, setSplit] = useState(94);
  const [dragging, setDragging] = useState(false);

  const splitRef = useRef(94);
  const targetRef = useRef(94);
  const manualRef = useRef<{ active: boolean; scrollYAtSet: number }>({ active: false, scrollYAtSet: 0 });
  const dragPointerRef = useRef<number | null>(null);
  const rafRef = useRef(0);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

    const computeScrollSplit = () => {
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight || 800;
      const start = vh * 0.78;
      const end = vh * 0.20 - rect.height;
      const raw = (start - rect.top) / Math.max(1, start - end);
      const progress = Math.max(0, Math.min(1, raw));
      // Smoothly move bar from 94% (bottom, daytime) up to 0% (top, nighttime) as user scrolls down.
      return 94 * (1 - progress);
    };

    const draw = () => {
      rafRef.current = 0;
      if (manualRef.current.active || dragPointerRef.current !== null) return;

      const diff = targetRef.current - splitRef.current;
      if (Math.abs(diff) < 0.05 || reducedMotion.matches) {
        splitRef.current = targetRef.current;
        setSplit(targetRef.current);
        return;
      }

      splitRef.current += diff * 0.055;
      setSplit(splitRef.current);
      rafRef.current = requestAnimationFrame(draw);
    };

    const onScroll = () => {
      if (dragPointerRef.current !== null) return;
      if (manualRef.current.active) {
        if (Math.abs(window.scrollY - manualRef.current.scrollYAtSet) < 70) return;
        manualRef.current.active = false;
      }
      targetRef.current = computeScrollSplit();
      if (!rafRef.current) rafRef.current = requestAnimationFrame(draw);
    };

    targetRef.current = computeScrollSplit();
    splitRef.current = targetRef.current;
    setSplit(targetRef.current);

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(rafRef.current);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  const updateFromClientY = (clientY: number) => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const pct = clamp(((clientY - rect.top) / Math.max(1, rect.height)) * 100, 0, 100);
    manualRef.current = { active: true, scrollYAtSet: window.scrollY };
    targetRef.current = pct;
    splitRef.current = pct;
    setSplit(pct);
  };

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    if (e.pointerType === "touch") {
      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const barY = rect.top + (splitRef.current / 100) * rect.height;
      if (Math.abs(e.clientY - barY) > 40) return;
    }
    dragPointerRef.current = e.pointerId;
    setDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
    updateFromClientY(e.clientY);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragPointerRef.current !== e.pointerId) return;
    updateFromClientY(e.clientY);
  };

  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragPointerRef.current !== e.pointerId) return;
    dragPointerRef.current = null;
    setDragging(false);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    let delta = 0;
    if (e.key === "ArrowUp") delta = -6;
    else if (e.key === "ArrowDown") delta = 6;
    else if (e.key === "Home") delta = -100;
    else if (e.key === "End") delta = 100;
    else return;
    e.preventDefault();
    const next = clamp(splitRef.current + delta, 0, 100);
    manualRef.current = { active: true, scrollYAtSet: window.scrollY };
    targetRef.current = next;
    splitRef.current = next;
    setSplit(next);
  };

  const nightRatio = Math.round(100 - split);

  return (
    <div
      ref={containerRef}
      className={`faq-day-night${dragging ? " is-dragging" : ""}`}
      role="slider"
      tabIndex={0}
      aria-label="Day to night Eiffel Tower comparison. Scroll or drag vertically to transition from day to night."
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={nightRatio}
      aria-valuetext={`${nightRatio}% night view`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onKeyDown={onKeyDown}
    >
      {/* Base layer: Nighttime view */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/images/faq/eiffel-night.webp"
        alt="Eiffel Tower illuminated at night"
        width={682}
        height={1024}
        className="faq-scene-img faq-scene-night"
        draggable={false}
        loading="lazy"
      />

      {/* Top layer: Daytime view clipped cleanly at the horizontal bar */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/images/faq/eiffel-day.webp"
        alt="Eiffel Tower in daytime"
        width={682}
        height={1024}
        className="faq-scene-img faq-scene-day"
        style={{ clipPath: `inset(0 0 ${100 - split}% 0)` }}
        draggable={false}
        loading="lazy"
      />

      {/* Subtle corner phase indicators */}
      <span
        className="faq-phase-tag is-day"
        aria-hidden="true"
        style={{ opacity: split > 14 ? 0.92 : 0 }}
      >
        Day
      </span>
      <span
        className="faq-phase-tag is-night"
        aria-hidden="true"
        style={{ opacity: split < 86 ? 0.92 : 0 }}
      >
        Night
      </span>

      {/* Horizontal slider bar */}
      <div
        className="faq-split-bar"
        aria-hidden="true"
        style={{ top: `${split}%` }}
      >
        <span className="faq-split-line" />
        <span className="faq-split-handle">
          <ChevronUpIcon size={13} />
          <ChevronDownIcon size={13} />
        </span>
      </div>
    </div>
  );
}
