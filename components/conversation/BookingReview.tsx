"use client";

import { useEffect, useRef } from "react";
import { type Flight, type Stay, type TripQuery, travellersText } from "@/lib/demo";
import { fmtShort } from "@/lib/dates";
import { bookingReviewData } from "@/lib/booking-actions";

type Props = {
  flight?: Flight;
  stay?: Stay;
  query?: TripQuery;
  hotelQuery: TripQuery | null;
  format: (value: number) => string;
  expired: boolean;
  onEdit: () => void;
  onCheckout?: () => void;
  onRemoveFlight?: () => void;
  onRemoveStay?: () => void;
  onRefreshFlight?: () => void;
  onRefreshStay?: () => void;
};

export function BookingReview({ flight, stay, query, hotelQuery, format, expired, onEdit, onCheckout, onRemoveFlight, onRemoveStay, onRefreshFlight, onRefreshStay }: Props) {
  const review = bookingReviewData(flight, stay, expired);
  const demoHotelCheckout = Boolean(onCheckout && !flight && stay?.booking && hotelQuery?.returnDate);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, []);

  if (review.status === "empty") return (
    <section className="commerce-panel commerce-booking" aria-label="Trip summary">
      <h3 ref={heading} tabIndex={-1}>Trip summary</h3>
      <p>No items selected yet. Choose a flight or a room rate and it will appear here.</p>
      <button type="button" className="btn-outline sm" onClick={onEdit}>Back to planning</button>
    </section>
  );
  return (
    <section className="commerce-panel commerce-booking" aria-label={onCheckout ? "Trip summary" : "Checkout preview"}>
      <h3 ref={heading} tabIndex={-1}>{onCheckout ? "Trip summary" : "Checkout preview"}</h3>
      <p>Selected items · no reservation or payment made</p>
      <div className="commerce-itinerary">
        {flight && <div>
          <strong>{flight.airline} · {flight.fromCode} → {flight.toCode}</strong>
          <span>{fmtShort(flight.depDate)} · {flight.depTime}–{flight.arrTime} · {query && travellersText(query)}</span>
          {flight.onward && <span>Onward to {flight.onward.toCode} · {fmtShort(flight.onward.depDate)} · {flight.onward.depTime}–{flight.onward.arrTime}</span>}
          {query?.returnDate && <span>Requested return: {fmtShort(query.returnDate)} · schedule unavailable</span>}
          {onRemoveFlight && <button type="button" className="link-btn" onClick={onRemoveFlight}>Remove flight</button>}
        </div>}
        {stay && <div>
          <strong>{stay.name}</strong>
          <span>{hotelQuery?.returnDate && fmtShort(hotelQuery.date) + "–" + fmtShort(hotelQuery.returnDate) + " · "}{stay.nights} nights</span>
          {stay.booking && <span>{stay.booking.roomName} · {stay.booking.rateName}</span>}
          {onRemoveStay && <button type="button" className="link-btn" onClick={onRemoveStay}>Remove stay</button>}
        </div>}
      </div>
      <details className="commerce-breakdown" open>
        <summary>Estimated price breakdown</summary>
        <dl>
          {flight && <div><dt>Flights · all travellers</dt><dd>{format(review.flightTotal)}</dd></div>}
          {stay && <div><dt>Stay · {stay.nights} nights</dt><dd>{format(review.stayTotal)}</dd></div>}
          <div><dt>Estimated checkout subtotal</dt><dd><strong>{format(review.subtotal)}</strong></dd></div>
          {review.separateCityTax !== undefined && <div><dt>Estimated city tax · payable at the hotel</dt><dd>{format(review.separateCityTax)}</dd></div>}
        </dl>
        <small>Final prices, fees and availability require a live quote.</small>
      </details>
      <div className="commerce-unavailable" role="status">
        <strong>{demoHotelCheckout ? "Demo hotel checkout available" : review.status === "selection-expired" ? "Your flight selection expired." : "Booking unavailable in this preview."}</strong>
        <p>Your choices are saved in this conversation. No reservation or payment has been made.</p>
      </div>
      <div className="trip-review-actions">
        <button type="button" className="link-btn" onClick={onEdit}>Back to options</button>
        {review.status === "selection-expired" && onRefreshFlight && <button type="button" className="btn-outline sm" onClick={onRefreshFlight}>Refresh flights</button>}
        {onRefreshStay && <button type="button" className="btn-outline sm" onClick={onRefreshStay}>Refresh stay</button>}
        {onCheckout
          ? <button type="button" className="btn-dark sm" disabled={review.status === "selection-expired"} onClick={onCheckout}>{demoHotelCheckout ? "Continue to demo checkout" : "Open checkout preview"}</button>
          : <a className="btn-dark sm" href="https://gomylz.com/" target="_blank" rel="noopener noreferrer">Open GoMylz</a>}
      </div>
    </section>
  );
}
