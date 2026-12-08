"use client";

import { useEffect, useRef, useState } from "react";
import { HOMEPAGE_HERO_POSTER as HERO_POSTER, HERO_VIDEO } from "@/lib/assets";

/** Full-bleed hero background: the existing cinematic video, with its poster and playback fallback. */
export function HeroMedia() {
  const ref = useRef<HTMLVideoElement>(null);
  const [videoOk, setVideoOk] = useState(true);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => {
      if (motion.matches) video.pause();
      else void video.play().catch(() => undefined);
    };
    update();
    motion.addEventListener("change", update);
    return () => motion.removeEventListener("change", update);
  }, []);

  return (
    <div className="hero-bg" aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="hero-photo" src={HERO_POSTER} alt="" />
      {videoOk && (
        <video
          ref={ref}
          className={playing ? "hero-video is-playing" : "hero-video"}
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
          poster={HERO_POSTER}
          onPlaying={() => setPlaying(true)}
          onError={() => setVideoOk(false)}
        >
          <source src={HERO_VIDEO} type="video/mp4" onError={() => setVideoOk(false)} />
        </video>
      )}
      <div className="hero-overlay" />
    </div>
  );
}
