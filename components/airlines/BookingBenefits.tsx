"use client";

import { useId, useState } from "react";
import { ArrowRight, Globe2, Plane } from "lucide-react";
import styles from "./BookingBenefits.module.css";

type Benefit = {
  theme: "clouds" | "wing" | "cabin" | "runway" | "route";
  label: string;
  title: string;
  description: string;
  image?: string;
};

function BenefitCard({ benefit }: { benefit: Benefit }) {
  const id = useId();
  const [hovered, setHovered] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const visible = hovered || expanded;

  return (
    <li
      className={`${styles.card} ${styles[benefit.theme]}`}
      data-visible={visible}
      onPointerEnter={event => {
        if (event.pointerType === "mouse") setHovered(true);
      }}
      onPointerLeave={() => setHovered(false)}
    >
      {benefit.theme === "cabin" ? (
        <div className={styles.cabinWindow} aria-hidden="true">
          <img src="/images/trending/airplane-window.png" alt="" loading="lazy" decoding="async" />
        </div>
      ) : benefit.image && (
        <img className={styles.photo} src={benefit.image} alt="" loading="lazy" decoding="async" />
      )}
      {(benefit.theme === "route" || benefit.theme === "clouds") && (
        <div className={styles.routeArt} aria-hidden="true">
          {benefit.theme === "route" && <Globe2 className={styles.globe} strokeWidth={0.55} />}
          <span className={styles.flightPath}><Plane size={26} strokeWidth={1.6} /></span>
        </div>
      )}
      <h3 className={styles.label}>
        <button
          type="button"
          aria-expanded={visible}
          aria-controls={id}
          onClick={() => {
            setExpanded(open => !open);
            setHovered(false);
          }}
          onKeyDown={event => {
            if (event.key === "Escape") {
              setExpanded(false);
              setHovered(false);
            }
          }}
        >
          {benefit.label}
          <span className={styles.arrow} aria-hidden="true"><ArrowRight size={18} /></span>
        </button>
      </h3>
      <div id={id} className={styles.reveal} aria-hidden={!visible}>
        <p><strong>{benefit.title}</strong> {benefit.description}</p>
      </div>
    </li>
  );
}

export function BookingBenefits({ benefits }: { benefits: readonly Benefit[] }) {
  return (
    <ul className={styles.grid} aria-label="Conversational booking benefits">
      {benefits.map(benefit => <BenefitCard key={benefit.theme} benefit={benefit} />)}
    </ul>
  );
}
