"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { FlyIcon } from "./Icons";

/** Editorial "Why plan with Mylz?" section with a scroll-triggered background plane shadow. */
export function WhyPlanSection() {
  const sectionRef = useRef<HTMLElement>(null);
  const [fly, setFly] = useState(false);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;

    const updateBounds = () => {
      section.style.setProperty("--flight-x", `${section.offsetWidth}px`);
      section.style.setProperty("--flight-y", `${section.offsetHeight}px`);
    };

    updateBounds();
    const resize = new ResizeObserver(updateBounds);
    resize.observe(section);

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (reducedMotion.matches || typeof IntersectionObserver === "undefined") {
      setFly(true);
      return () => resize.disconnect();
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.intersectionRatio >= 0.5 || (entry.isIntersecting && entry.boundingClientRect.top <= window.innerHeight * 0.5)) {
            updateBounds();
            setFly(true);
            observer.disconnect();
            break;
          }
        }
      },
      { threshold: [0.25, 0.5, 0.75] }
    );

    observer.observe(section);

    return () => {
      observer.disconnect();
      resize.disconnect();
    };
  }, []);

  return (
    <section
      ref={sectionRef}
      className="why-plan-section"
      id="how"
      aria-labelledby="feature-title"
      data-plane-fly={fly ? "true" : "false"}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/images/plane-shadow.png"
        alt=""
        aria-hidden="true"
        width={1024}
        height={682}
        className="why-plan-plane"
      />
      <div className="why-plan-inner">
        <h2 id="feature-title" className="why-plan-heading">
          <span className="why-plan-script">Why plan with Mylz?</span>
          <span className="why-plan-title">Your journey, made simpler.</span>
        </h2>
        <p className="why-plan-copy">
          From finding the right flights and stays to comparing options and booking with confidence,
          Mylz brings everything together in one seamless travel experience.
        </p>
        <div className="why-plan-actions">
          <Link className="btn-outline why-plan-cta" href="/chat?new=1">
            Plan with Mylz <FlyIcon />
          </Link>
        </div>
      </div>
    </section>
  );
}
