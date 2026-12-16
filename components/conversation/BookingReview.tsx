"use client";

import { useEffect, useRef } from "react";
import { type Flight, type Stay, type TripQuery, travellersText } from "@/lib/demo";
import { fmtShort } from "@/lib/dates";
import { bookingReviewData } from "@/lib/booking-actions";

type Props = {
  flight?: Flight;
  stay?: Stay;
  query: TripQuery;
  hotelQuery: TripQuery | null;
  format: (value: number) => string;
  expired: boolean;
  onEdit: () => void;
  onRefreshFlight?: () => void;
  onRefreshStay?: () => void;
};

export function BookingReview({ flight, stay, query, hotelQuery, format, expired, onEdit, onRefreshFlight, onRefreshStay }: Props) {
  const review = bookingReviewData(flight, stay, expired);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, []);

  if (review.status === "empty") return null;
  return (
    <section className="commerce-panel commerce-booking" aria-label="Review trip">
      <h3 ref={heading} tabIndex={-1}>Review your trip</h3>
      <div className="commerce-itinerary">
        {flight && <div>
          <strong>{flight.airline} · {flight.fromCode} → {flight.toCode}</strong>
          <span>{fmtShort(flight.depDate)} · {flight.depTime}–{flight.arrTime} · {travellersText(query)}</span>
          {flight.onward && <span>Onward to {flight.onward.toCode} · {fmtShort(flight.onward.depDate)} · {flight.onward.depTime}–{flight.onward.arrTime}</span>}
          {query.returnDate && <span>Return {fmtShort(query.returnDate)} · schedule unavailable in this sample</span>}
        </div>}
        {stay && <div>
          <strong>{stay.name}</strong>
          <span>{hotelQuery && fmtShort(hotelQuery.date) + "–" + fmtShort(hotelQuery.returnDate!) + " · "}{stay.nights} nights</span>
          {stay.booking && <span>{stay.booking.roomName} · {stay.booking.rateName}</span>}
        </div>}
      </div>
      <details className="commerce-breakdown" open>
        <summary>Sample price breakdown</summary>
        <dl>
          {flight && <div><dt>Flights · all travellers</dt><dd>{format(review.flightTotal)}</dd></div>}
          {stay && <div><dt>Stay · {stay.nights} nights</dt><dd>{format(review.stayTotal)}</dd></div>}
          <div><dt>Sample subtotal</dt><dd><strong>{format(review.subtotal)}</strong></dd></div>
          {review.separateCityTax !== undefined && <div><dt>Sample city tax · shown separately</dt><dd>{format(review.separateCityTax)}</dd></div>}
        </dl>
        <small>Final prices, fees and availability require a live quote.</small>
      </details>
      <div className="commerce-unavailable" role="status">
        <strong>{review.status === "selection-expired" ? "Sample flight selection expired." : "Booking unavailable in this preview."}</strong>
        <p>Your choices are saved in this conversation. No reservation or payment has been made.</p>
      </div>
      <div className="commerce-panel-head">
        <button type="button" className="link-btn" onClick={onEdit}>Back to options</button>
        {review.status === "selection-expired" && onRefreshFlight && <button type="button" className="btn-outline sm" onClick={onRefreshFlight}>Refresh sample flights</button>}
        {onRefreshStay && <button type="button" className="btn-outline sm" onClick={onRefreshStay}>Refresh sample stay</button>}
        <a className="btn-dark sm" href="https://gomylz.com/" target="_blank" rel="noopener noreferrer">Open GoMylz</a>
      </div>
    </section>
  );
}
