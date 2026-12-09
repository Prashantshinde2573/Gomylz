"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Star } from "lucide-react";
import { ChevronLeftIcon, ChevronRightIcon } from "./Icons";

const reviews = [
  { name: "Emily Carter", role: "Product designer · Seattle", photo: "emily-carter", quote: "I put our dates and budget in one message and had a shortlist for Lisbon in minutes. It was easy to compare the options before deciding." },
  { name: "Daniel Brooks", role: "Operations manager · London", photo: "daniel-brooks", quote: "I needed a later departure and a hotel near the station. I could ask for both in the same conversation and narrow down the trip from there." },
  { name: "Sofia Martin", role: "Marketing consultant · Madrid", photo: "sofia-martin", quote: "I had a few days free and no destination in mind. I compared a couple of city breaks and found one that worked with my dates." },
  { name: "Charlotte Evans", role: "Architect · Manchester", photo: "emily-carter", quote: "Our weekend in Copenhagen came together over a coffee. I especially liked being able to explain the sort of neighbourhood we wanted, rather than opening a dozen filters." },
  { name: "Lucas Bennett", role: "Software engineer · Toronto", photo: "daniel-brooks", quote: "A morning flight, a central hotel, and room in the budget for a good dinner. Having everything together made the choice feel simple." },
  { name: "Isabella Rossi", role: "Creative director · Milan", photo: "sofia-martin", quote: "I asked for somewhere quiet by the sea and refined the suggestions as we chatted. It felt like planning the trip with someone who understood what I meant." },
  { name: "Amelia Thompson", role: "Photographer · Melbourne", photo: "emily-carter", quote: "We changed our dates halfway through planning. I could keep the conversation going and compare the new options without starting over. Such a calmer way to plan." },
  { name: "Oliver Fischer", role: "Project manager · Berlin", photo: "daniel-brooks", quote: "The flight and stay options were easy to review side by side. We found a long weekend in Porto that fitted our schedule beautifully." },
  { name: "Camille Laurent", role: "Brand strategist · Paris", photo: "sofia-martin", quote: "I usually spend an evening comparing tabs. This time I described our trip, made a few adjustments, and had a clear shortlist before dinner." },
];

function circularOffset(index: number, active: number, length: number): number {
  let diff = index - active;
  if (diff > length / 2) diff -= length;
  if (diff < -length / 2) diff += length;
  return diff;
}

export function ReviewWall() {
  const [active, setActive] = useState(0);
  const [dragX, setDragX] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const prevActiveRef = useRef(0);
  const pointerRef = useRef<{ id: number; startX: number; moved: boolean } | null>(null);
  const suppressClickRef = useRef(false);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReducedMotion(media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);

  const step = useCallback((delta: number) => {
    setActive((cur) => {
      prevActiveRef.current = cur;
      return (cur + delta + reviews.length) % reviews.length;
    });
  }, []);

  const goTo = useCallback((index: number) => {
    setActive((cur) => {
      prevActiveRef.current = cur;
      return index;
    });
  }, []);

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    pointerRef.current = { id: e.pointerId, startX: e.clientX, moved: false };
    suppressClickRef.current = false;
    setDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const ptr = pointerRef.current;
    if (!ptr || ptr.id !== e.pointerId) return;
    const dx = e.clientX - ptr.startX;
    if (Math.abs(dx) > 6) ptr.moved = true;
    setDragX(dx);
  };

  const finishDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const ptr = pointerRef.current;
    if (!ptr || ptr.id !== e.pointerId) return;
    const dx = e.clientX - ptr.startX;
    if (ptr.moved) suppressClickRef.current = true;
    pointerRef.current = null;
    setDragging(false);
    setDragX(0);
    if (dx <= -48) step(1);
    else if (dx >= 48) step(-1);
  };

  const prevActive = prevActiveRef.current;

  return (
    <div
      className="dawn-reviews"
      role="region"
      aria-roledescription="carousel"
      aria-label="Sample customer reviews"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft") {
          e.preventDefault();
          step(-1);
        } else if (e.key === "ArrowRight") {
          e.preventDefault();
          step(1);
        }
      }}
    >
      <div
        className={`dawn-review-stage${dragging ? " is-dragging" : ""}`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={finishDrag}
        onPointerCancel={finishDrag}
      >
        <div className="dawn-review-deck">
          {reviews.map((review, index) => {
            const diff = circularOffset(index, active, reviews.length);
            const prevDiff = circularOffset(index, prevActive, reviews.length);
            const wrapped = Math.abs(diff - prevDiff) > 2;
            const progress = diff + dragX / 340;
            const abs = Math.abs(progress);
            const opacity = abs < 0.5 ? 1 - abs * 1.35 : abs <= 2.3 ? Math.max(0.18, 0.28 - (abs - 1) * 0.08) : 0;
            const origin = progress < 0 ? "bottom right" : progress > 0 ? "bottom left" : "center bottom";
            const visible = abs <= 2.35;

            return (
              <figure
                key={review.name}
                className={`dawn-review-card${diff === 0 ? " is-active" : ""}`}
                aria-hidden={diff !== 0}
                onClick={() => {
                  if (suppressClickRef.current) {
                    suppressClickRef.current = false;
                    return;
                  }
                  if (diff !== 0 && visible) goTo(index);
                }}
                style={{
                  transform: `translate3d(${progress * 108}%, 0, 0) rotate(${progress * 7}deg)`,
                  transformOrigin: origin,
                  opacity,
                  zIndex: 10 - Math.round(abs),
                  pointerEvents: visible ? "auto" : "none",
                  transition: dragging || wrapped || reducedMotion ? "none" : undefined,
                }}
              >
                <div className="wall-stars" aria-label="5 out of 5 stars">
                  {Array.from({ length: 5 }, (_, i) => (
                    <Star key={i} size={14} fill="currentColor" aria-hidden="true" />
                  ))}
                </div>
                <blockquote>“{review.quote}”</blockquote>
                <figcaption>
                  <img src={`/images/reviews/${review.photo}.webp`} width={44} height={44} alt="" loading="lazy" />
                  <span>
                    <strong>{review.name}</strong>
                    <small>{review.role}</small>
                  </span>
                </figcaption>
              </figure>
            );
          })}
        </div>
      </div>

      <div className="dawn-review-arrows">
        <button
          type="button"
          className="dawn-review-arrow"
          aria-label="Previous testimonial"
          onClick={() => step(-1)}
        >
          <ChevronLeftIcon size={17} />
        </button>
        <button
          type="button"
          className="dawn-review-arrow"
          aria-label="Next testimonial"
          onClick={() => step(1)}
        >
          <ChevronRightIcon size={17} />
        </button>
      </div>
    </div>
  );
}
