"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, BedDouble, Check, CircleCheck, CreditCard, LoaderCircle, LockKeyhole, Plane, Wallet, X } from "lucide-react";
import { useCurrency } from "@/components/CurrencyProvider";
import { fmtLong } from "@/lib/dates";
import { demoFlightSegments, travellersText, type Flight, type Stay, type TripQuery } from "@/lib/demo";
import { demoTripCheckoutKey, getDemoTrip, saveDemoTrip, testPaymentOutcome, demoPaymentLabels, type DemoFlightDetails, type DemoPaymentMethod, type DemoTrip } from "@/lib/demo-booking";
import { bookingReviewData } from "@/lib/booking-actions";
import { hotelInfo } from "@/lib/stays";
import ui from "./InChatCheckout.module.css";

type Props = {
  id: string;
  flight?: Flight;
  stay?: Stay;
  flightQuery: TripQuery | null;
  hotelQuery: TripQuery | null;
  expiresAt: number;
  onClose: () => void;
  onExplore: () => void;
  onNewChat: () => void;
  onPayment: () => void;
  onConfirmed: (trip: DemoTrip) => void;
};

const fullDate = (date: string) => fmtLong(date) + " " + date.slice(0, 4);
const guestAt = (index: number) => ({ given: index ? `Traveller ${index + 1}` : "Demo", family: "Guest" });

export function InChatCheckout({ id, flight, stay, flightQuery, hotelQuery, expiresAt, onClose, onExplore, onNewChat, onPayment, onConfirmed }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const stageTitle = useRef<HTMLHeadingElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const { currency, format } = useCurrency();
  const checkoutKey = demoTripCheckoutKey(id, flight, flightQuery, stay, hotelQuery);
  const [stage, setStage] = useState<"travellers" | "payment">("travellers");
  const [receipt, setReceipt] = useState<DemoTrip | null>(null);
  const [travellers, setTravellers] = useState(() => Array.from({ length: flight && flightQuery ? flightQuery.adults + flightQuery.children : 1 }, () => ({ given: "", family: "" })));
  const [email, setEmail] = useState("");
  const [method, setMethod] = useState<DemoPaymentMethod>("card");
  const [scenario, setScenario] = useState("approve");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [expired, setExpired] = useState(false);

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    try {
      const reference = sessionStorage.getItem(checkoutKey);
      if (reference) setReceipt(getDemoTrip(localStorage, reference));
    } catch { /* Saving will report any browser-storage error. */ }
    const hold = flight ? window.setTimeout(() => setExpired(true), Math.max(0, expiresAt - Date.now())) : undefined;
    return () => {
      window.clearTimeout(timer.current);
      window.clearTimeout(hold);
      element?.close();
      document.body.style.overflow = previousOverflow;
    };
  }, [checkoutKey, expiresAt, flight]);

  useEffect(() => {
    stageTitle.current?.focus();
  }, [stage, receipt]);

  const quote = bookingReviewData(flight, stay);
  const legs = flight && flightQuery ? demoFlightSegments(flight, flightQuery) : [];
  const flightInfo: DemoFlightDetails | undefined = flight && flightQuery ? {
    airline: flight.airline, route: flightQuery.returnDate && !flight.onward && legs.length > 1 ? `${flight.fromCode} ↔ ${flight.toCode}` : legs.map(leg => leg.fromCode).concat(legs.at(-1)!.toCode).join(" → "),
    destination: flight.onward?.toCity ?? flight.toCity, guests: travellersText(flightQuery), cabin: flight.cabin,
    bagAllowance: `${flight.carryOn} carry-on · ${flight.checked} checked per traveller`,
    legs: legs.map(leg => ({ route: `${leg.fromCode} → ${leg.toCode}`, date: leg.depDate, arrivalDate: leg.arrDate,
      departure: leg.depTime, arrival: leg.arrTime, number: leg.flightNo, airline: leg.airline })),
  } : undefined;
  const hotel = stay && hotelQuery ? hotelInfo(stay, hotelQuery) : undefined;
  const booking = stay?.booking;
  const place = hotelQuery && stay ? hotelQuery.to.label : flightInfo?.destination;
  const due = format(quote.subtotal);

  function next(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (travellers.some(({ given, family }) => !given.trim() || !family.trim())) {
      setError("Enter a first and last name for each traveller.");
      return;
    }
    setError("");
    onPayment();
    setStage("payment");
  }

  function pay() {
    if (timer.current !== undefined || expired || (flight && Date.now() >= expiresAt)) return;
    setError("");
    setSubmitting(true);
    timer.current = window.setTimeout(() => {
      timer.current = undefined;
      setSubmitting(false);
      if (flight && Date.now() >= expiresAt) { setExpired(true); return; }
      if (testPaymentOutcome(method, scenario === "decline") === "declined") {
        setError("The test card was declined. Your details are still here. Try again with the approved test card or choose the test wallet.");
        setScenario("approve");
        return;
      }
      const names = travellers.map(person => `${person.given.trim()} ${person.family.trim()}`);
      const details = {
        leadGuest: names[0], passengers: names,
        payment: { currency, method, roomTotal: format(quote.stayTotal), flightTotal: format(quote.flightTotal),
          fees: format(0), total: due, cityTax: format(quote.separateCityTax ?? 0) },
      };
      const hotelDetails = stay && booking && hotel && hotelQuery?.returnDate ? {
        hotel: { name: stay.name, address: hotel.address, photo: hotel.photos[0] },
        stay: { checkIn: hotelQuery.date, checkOut: hotelQuery.returnDate, guests: travellersText(hotelQuery),
          rooms: hotelQuery.rooms ?? 1, room: booking.roomName, rate: booking.rateName,
          cancellation: booking.refundable && booking.cancelUntil
            ? `Free cancellation until ${fullDate(booking.cancelUntil)}. ${format(booking.cancellationFeeGBP)} fee after.`
            : "Non-refundable room rate." },
      } : undefined;
      const trip = flightInfo ? { ...details, ...hotelDetails, flight: flightInfo } : hotelDetails && { ...details, ...hotelDetails };
      if (!trip) { setError("This selection couldn’t be booked. Return to your trip and choose a room or flight."); return; }
      let saved: DemoTrip;
      let existing: DemoTrip | null;
      try {
        const reference = sessionStorage.getItem(checkoutKey);
        existing = reference ? getDemoTrip(localStorage, reference) : null;
        saved = existing ?? saveDemoTrip(localStorage, sessionStorage, checkoutKey, trip);
      } catch {
        setError("This browser couldn’t save the demo booking. Check that browser storage is available, then try again.");
        return;
      }
      setReceipt(saved);
      if (!existing) onConfirmed(saved);
    }, 850);
  }

  return <dialog ref={dialog} className={`${ui.dialog} ${receipt ? ui.confirmation : ""}`} aria-labelledby="checkout-stage-title" onCancel={event => {
    event.preventDefault();
    if (!submitting) onClose();
  }}>
    <button type="button" className={ui.close} aria-label={receipt ? "Close confirmation" : "Close checkout"} disabled={submitting} onClick={onClose}><X size={21} /></button>
    {receipt ? <div className={ui.thankYou}>
      <div className={ui.successHero}>
        <span className={ui.successIcon}><CircleCheck size={31} aria-hidden="true" /></span>
        <p className={ui.kicker}>DEMO BOOKING CONFIRMED</p>
        <h2 id="checkout-stage-title" ref={stageTitle} tabIndex={-1}>Thank you, {receipt.leadGuest.split(" ")[0]}.</h2>
        <p>Your {receipt.flight && receipt.hotel ? "flight and stay" : receipt.flight ? "flight" : "stay"} is confirmed in the demo and saved to My Trips.</p>
      </div>
      <div className={ui.receipt}>
        <div><span>Booking reference</span><strong>{receipt.reference}</strong></div>
        <div><span>Demo amount paid</span><strong>{receipt.payment.total}</strong></div>
        {receipt.flight && <p><Plane size={17} aria-hidden="true" /> {receipt.flight.route} · {fmtLong(receipt.flight.legs[0].date)}</p>}
        {receipt.hotel && receipt.stay && <p><BedDouble size={17} aria-hidden="true" /> {receipt.hotel.name} · {fmtLong(receipt.stay.checkIn)} to {fmtLong(receipt.stay.checkOut)}</p>}
      </div>
      <div className={ui.successActions}>
        <button type="button" className="btn-dark sm" onClick={onNewChat}>Start New Chat <ArrowRight size={16} /></button>
        <button type="button" className="btn-outline sm" onClick={onExplore}>Explore More</button>
      </div>
    </div> : <>
      <header className={ui.header}>
        <p className={ui.kicker}>MYLZ CHECKOUT <span>DEMO</span></p>
        <h2 id="checkout-stage-title" ref={stageTitle} tabIndex={-1}>{stage === "travellers" ? (flight ? "Who’s flying?" : "Who’s checking in?") : "Review and pay"}</h2>
        <ol className={ui.steps} aria-label="Checkout progress">
          <li aria-current={stage === "travellers" ? "step" : undefined}><span>{stage === "payment" ? <Check size={13} aria-label="Complete" /> : "1"}</span>Travellers</li>
          <li aria-current={stage === "payment" ? "step" : undefined}><span>2</span>Payment</li>
        </ol>
      </header>
      <form id="in-chat-booking" className={ui.form} onSubmit={stage === "travellers" ? next : event => { event.preventDefault(); pay(); }}>
        <div className={ui.body}>
          <section className={ui.fieldsPanel} aria-label={stage === "travellers" ? "Traveller details" : "Payment options"}>
            {stage === "travellers" ? <>
              <div className={ui.sectionHead}><h3>Traveller details</h3><button type="button" className={ui.demoFill} onClick={() => {
                setTravellers(travellers.map((_, i) => guestAt(i))); setEmail("demo.guest@example.com"); setError("");
              }}>Demo Fill</button></div>
              <p className={ui.muted}>Use fictional details. Traveller names are saved with this demo booking.</p>
              {travellers.map((person, index) => <fieldset key={index} className={ui.person}>
                <legend>{index ? `Traveller ${index + 1}` : "Lead traveller"}</legend>
                <div className={ui.fields}>{(["given", "family"] as const).map(field => <label key={field}>{field === "given" ? "First name" : "Last name"}<input required maxLength={70} autoComplete="off" value={person[field]} onChange={event => {
                  const value = event.currentTarget.value;
                  setTravellers(items => items.map((item, i) => i === index ? { ...item, [field]: value } : item));
                }}/></label>)}</div>
              </fieldset>)}
              <label className={ui.email}>Contact email<input required maxLength={120} type="email" autoComplete="off" value={email} onChange={event => setEmail(event.currentTarget.value)} /></label>
            </> : <>
              <div className={ui.guestSummary}><div><span>Lead traveller</span><strong>{travellers[0].given} {travellers[0].family}</strong></div><button type="button" className="link-btn" disabled={submitting} onClick={() => { setError(""); setStage("travellers"); }}>Edit details</button></div>
              <fieldset className={ui.methods} disabled={submitting}>
                <legend>Test payment method</legend>
                {(["card", "wallet"] as const).map(id => <label key={id}>
                  <input type="radio" name="demo-payment" checked={method === id} onChange={() => { setMethod(id); setError(""); }} />
                  {id === "card" ? <CreditCard size={21} aria-hidden="true" /> : <Wallet size={21} aria-hidden="true" />}
                  <span><strong>{demoPaymentLabels[id]}</strong><small>{id === "card" ? "Visa •••• 4242" : "Simulated wallet"}</small></span>
                </label>)}
              </fieldset>
              {method === "card" && <details className={ui.scenario}><summary>Test a declined payment</summary>
                <label><input type="checkbox" checked={scenario === "decline"} disabled={submitting} onChange={event => setScenario(event.currentTarget.checked ? "decline" : "approve")} /> Decline the next card payment</label>
              </details>}
            </>}
            {(error || expired) && <p className={ui.error} role="alert">{expired ? "This sample flight expired. Close checkout and refresh flight options to continue." : error}</p>}
            {submitting && <p className={ui.muted} role="status">Processing your test payment…</p>}
          </section>
          <aside className={ui.summary} aria-label="Trip and price summary">
            <p className={ui.kicker}>YOUR TRIP</p>
            <h3>{place ?? "Trip summary"}</h3>
            {flightInfo && <div className={ui.segment}><Plane size={19} aria-hidden="true" /><div><strong>{flightInfo.route}</strong><span>{flightInfo.airline} · {flightInfo.cabin} · {flightInfo.guests}</span>
              {flightInfo.legs.map((leg, i) => <span key={i}>{flightInfo.legs.length > 1 && leg.route + " · "}{leg.airline !== flightInfo.airline && leg.airline + " · "}{fullDate(leg.date)} · {leg.departure}–{leg.arrival}{leg.date !== leg.arrivalDate ? " (+1 day)" : ""}</span>)}
              <span>{flightInfo.bagAllowance}</span>
              {flightQuery?.returnDate && !flightInfo.legs.some(leg => leg.date === flightQuery.returnDate) && <span>Outbound only · no return flight in this selection</span>}
            </div></div>}
            {stay && hotelQuery && <div className={ui.segment}><BedDouble size={19} aria-hidden="true" /><div><strong>{stay.name}</strong><span>{booking?.roomName} · {booking?.rateName}</span><span>{fmtLong(hotelQuery.date)} to {hotelQuery.returnDate && fmtLong(hotelQuery.returnDate)} · {stay.nights} {stay.nights === 1 ? "night" : "nights"}</span><span>{travellersText(hotelQuery)} · {hotelQuery.rooms ?? 1} {(hotelQuery.rooms ?? 1) === 1 ? "room" : "rooms"}</span></div></div>}
            <dl className={ui.summaryPrice}>
              {flight && <div><dt>Flights</dt><dd>{format(quote.flightTotal)}</dd></div>}
              {stay && <div><dt>Stay</dt><dd>{format(quote.stayTotal)}</dd></div>}
              <div className={ui.due}><dt>Demo total</dt><dd>{due}</dd></div>
              {quote.separateCityTax !== undefined && <div><dt>Estimated tax at property</dt><dd>{format(quote.separateCityTax)}</dd></div>}
            </dl>
          </aside>
        </div>
        <footer className={ui.footer}>
          <p><LockKeyhole size={15} aria-hidden="true" /> Test payment only. No real charge.</p>
          <div>
            {stage === "payment" && <button className="link-btn" type="button" disabled={submitting} onClick={() => { setError(""); setStage("travellers"); }}><ArrowLeft size={16} /> Back</button>}
            <button className="btn-dark sm" type="submit" disabled={submitting || expired}>
              {submitting ? <><LoaderCircle className={ui.spinner} size={17} /> Processing…</> : stage === "travellers" ? <>Continue to payment <ArrowRight size={16} /></> : `Pay ${due} · Demo`}
            </button>
          </div>
        </footer>
      </form>
    </>}
  </dialog>;
}
