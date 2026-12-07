"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import { Star } from "lucide-react";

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

function ReviewCard({ review }: { review: typeof reviews[number] }) {
  return <figure className="wall-review">
    <div className="wall-stars" aria-label="5 out of 5 stars">{Array.from({ length: 5 }, (_, i) => <Star key={i} size={14} fill="currentColor" aria-hidden="true" />)}</div>
    <blockquote>{review.quote}</blockquote>
    <figcaption>
      <img src={`/images/reviews/${review.photo}.webp`} width={44} height={44} alt="" loading="lazy" />
      <span><strong>{review.name}</strong><small>{review.role}</small></span>
    </figcaption>
  </figure>;
}

function MobileReviews() {
  const viewport = useRef<HTMLDivElement>(null);
  const touching = useRef(false);
  const resumeAt = useRef(0);
  useEffect(() => {
    const el = viewport.current;
    if (!el) return;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const mobile = matchMedia("(max-width: 640px)");
    let frame = 0, previous = 0, period = 0, remainder = 0;
    const measure = () => {
      period = (el.firstElementChild as HTMLElement)?.getBoundingClientRect().width || 0;
      if (period) el.scrollLeft = period;
    };
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    measure();
    const tick = (time: number) => {
      const elapsed = previous ? Math.min(time - previous, 50) : 0;
      previous = time;
      if (mobile.matches && !motion.matches && !touching.current && time > resumeAt.current && period) {
        remainder += elapsed * .025;
        const pixels = Math.floor(remainder);
        if (pixels) { el.scrollLeft += pixels; remainder -= pixels; }
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(frame); observer.disconnect(); };
  }, []);
  return <div className="review-mobile-loop" ref={viewport} role="region" aria-label="Sample customer reviews. Swipe to browse." tabIndex={0}
    onPointerDown={() => { touching.current = true; }}
    onPointerUp={() => { touching.current = false; resumeAt.current = performance.now() + 1400; }}
    onPointerCancel={() => { touching.current = false; resumeAt.current = performance.now() + 1400; }}
    onFocus={() => { touching.current = true; }} onBlur={() => { touching.current = false; }}
    onScroll={() => {
      const el = viewport.current;
      const period = (el?.firstElementChild as HTMLElement)?.getBoundingClientRect().width || 0;
      if (!el || !period) return;
      if (el.scrollLeft >= period * 2) el.scrollLeft -= period;
      else if (el.scrollLeft < period * .5) el.scrollLeft += period;
    }}>
    {[0, 1, 2].map(copy => <div className="review-mobile-set" key={copy} aria-hidden={copy !== 1 ? true : undefined}>
      {reviews.map(review => <ReviewCard key={review.name} review={review} />)}
    </div>)}
  </div>;
}

export function ReviewWall() {
  return <div className="review-wall">
    <div className="review-wall-window" role="region" aria-label="Sample customer reviews">
      <div className="review-wall-columns">
        {[0, 1, 2].map(column => <div className="review-wall-column" key={column} tabIndex={0} aria-label={`Review column ${column + 1}. Hover or focus to pause.`}>
          <div className="review-wall-track" style={{ "--wall-duration": `${48 + column * 7}s`, "--wall-delay": `${column * -9}s` } as CSSProperties}>
            {[0, 1].map(copy => <div className="review-wall-set" key={copy} aria-hidden={copy === 1 ? true : undefined}>
              {reviews.filter((_, index) => index % 3 === column).map(review => <ReviewCard key={review.name} review={review} />)}
            </div>)}
          </div>
        </div>)}
      </div>
    </div>
    <MobileReviews />
  </div>;
}
