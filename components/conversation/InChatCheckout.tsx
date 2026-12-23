"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, BedDouble, Check, CreditCard, LoaderCircle, LockKeyhole, Luggage, Plane, Wallet, X } from "lucide-react";
import { useCurrency } from "@/components/CurrencyProvider";
import { cityForPlace } from "@/lib/airports";
import { DEMO_BAG_PRICE_GBP, emptyTraveller, fictionalTraveller, travellerError, travellerSlots, type CheckoutParty, type TravellerDetails } from "@/lib/demo-travellers";
import { CheckoutTravellers } from "./CheckoutTravellers";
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
  savedParty?: CheckoutParty;
  onPartySaved: (party: CheckoutParty) => void;
  onPayment: () => void;
  onConfirmed: (trip: DemoTrip) => void;
};

const fullDate = (date: string) => fmtLong(date) + " " + date.slice(0, 4);
type CheckoutStage = "travellers" | "baggage" | "payment";

export function InChatCheckout({ id, flight, stay, flightQuery, hotelQuery, expiresAt, onClose, onExplore, onNewChat, savedParty, onPartySaved, onPayment, onConfirmed }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const stageTitle = useRef<HTMLHeadingElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const { currency, format } = useCurrency();
  const checkoutKey = demoTripCheckoutKey(id, flight, flightQuery, stay, hotelQuery);
  const slots = travellerSlots(flight ? flightQuery : null, stay ? hotelQuery : null);
  const partyKinds = slots.map(slot => slot.child ? "C" : "A").join("");
  const reusableParty = savedParty?.kinds === partyKinds ? savedParty : undefined;
  const [stage, setStage] = useState<CheckoutStage>("travellers");
  const [receipt, setReceipt] = useState<DemoTrip | null>(null);
  const [travellers, setTravellers] = useState(() => slots.map(() => ({ ...emptyTraveller })));
  const [contact, setContact] = useState({ email: "", phone: "" });
  const [activeTraveller, setActiveTraveller] = useState<number | null>(0);
  const [baggage, setBaggage] = useState<Record<number, number>>({});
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
    if (dialog.current) dialog.current.scrollTop = 0;
    stageTitle.current?.focus({ preventScroll: true });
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
  const place = hotelQuery && stay ? cityForPlace(hotelQuery.to.code)?.city ?? hotelQuery.to.label : flightInfo?.destination;
  const flightDate = legs[0]?.depDate;
  const passportThrough = legs.at(-1)?.arrDate;
  const bags = Object.values(baggage).reduce((total, count) => total + count, 0);
  const bagPrice = DEMO_BAG_PRICE_GBP * legs.length;
  const bagTotal = bags * bagPrice;
  const due = format(quote.subtotal + bagTotal);
  const steps: CheckoutStage[] = flight ? ["travellers", "baggage", "payment"] : ["travellers", "payment"];
  const stepLabel = { travellers: "Travellers", baggage: "Luggage", payment: "Payment" };
  const stageHeading = { travellers: flight ? "Who’s flying?" : "Who’s checking in?", baggage: "Luggage", payment: "Review and pay" };

  function validate(index: number) {
    const slot = slots[index];
    return travellerError(travellers[index], slot, (slot.flying ? flightDate : hotelQuery?.date) ?? flightDate ?? "",
      slot.flying ? passportThrough : undefined, index === 0 ? contact : undefined);
  }

  function changeTraveller(index: number, field: keyof TravellerDetails, value: string) {
    setError("");
    setTravellers(people => people.map((person, i) => i === index ? { ...person, [field]: value } : person));
  }

  function fillTravellers() {
    setTravellers(slots.map((slot, index) => fictionalTraveller(slot, index, (slot.flying ? flightDate : hotelQuery?.date) ?? flightDate ?? "")));
    setContact({ email: "demo.guest@example.com", phone: "+1 202 555 0142" });
    setActiveTraveller(null);
    setError("");
  }

  function showPayment() {
    onPayment();
    setStage("payment");
  }

  function next(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const invalid = slots.findIndex((_, index) => Boolean(validate(index)));
    if (invalid !== -1) {
      setActiveTraveller(invalid);
      setError(`${slots[invalid].label}. ${validate(invalid)}`);
      return;
    }
    setError("");
    onPartySaved({ travellers, contact, kinds: partyKinds });
    if (flight) setStage("baggage");
    else showPayment();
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
          fees: format(0), ...(bags ? { baggage: format(bagTotal) } : {}), total: due, cityTax: format(quote.separateCityTax ?? 0) },
      };
      const hotelDetails = stay && booking && hotel && hotelQuery?.returnDate ? {
        hotel: { name: stay.name, address: hotel.address, photo: hotel.photos[0] },
        stay: { checkIn: hotelQuery.date, checkOut: hotelQuery.returnDate, guests: travellersText(hotelQuery),
          rooms: hotelQuery.rooms ?? 1, room: booking.roomName, rate: booking.rateName,
          cancellation: booking.refundable && booking.cancelUntil
            ? `Free cancellation until ${fullDate(booking.cancelUntil)}. ${format(booking.cancellationFeeGBP)} fee after.`
            : "Non-refundable room rate." },
      } : undefined;
      const trip = flightInfo ? { ...details, ...hotelDetails, flight: { ...flightInfo, extraBags: bags } } : hotelDetails && { ...details, ...hotelDetails };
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
        <span className={ui.successIcon}><Check size={20} strokeWidth={2.2} aria-hidden="true" /></span>
        <div>
          <h2 id="checkout-stage-title" ref={stageTitle} tabIndex={-1}>Booking confirmed</h2>
          <p>Thanks, {receipt.leadGuest.split(" ")[0]}. Your demo booking is saved in My Trips.</p>
        </div>
      </div>
      <div className={ui.receipt}>
        <div className={ui.receiptItems}>
          {receipt.flight && <div className={ui.receiptItem}><Plane size={18} aria-hidden="true" /><div><strong>{receipt.flight.route}</strong><span>{receipt.flight.airline} · {fmtLong(receipt.flight.legs[0].date)}</span></div></div>}
          {receipt.hotel && receipt.stay && <div className={ui.receiptItem}><BedDouble size={18} aria-hidden="true" /><div><strong>{receipt.hotel.name}</strong><span>{fmtLong(receipt.stay.checkIn)} – {fmtLong(receipt.stay.checkOut)}</span></div></div>}
        </div>
        <dl className={ui.receiptMeta}>
          <div><dt>Booking reference</dt><dd>{receipt.reference}</dd></div>
          <div><dt>Demo amount paid</dt><dd>{receipt.payment.total}</dd></div>
        </dl>
      </div>
      <div className={ui.successActions}>
        <button type="button" className="btn-dark sm" onClick={onNewChat}>Start New Chat <ArrowRight size={16} /></button>
        <button type="button" className="btn-outline sm" onClick={onExplore}>Explore More</button>
      </div>
    </div> : <>
      <header className={ui.header}>
        <p className={ui.kicker}>Checkout <span>Demo</span></p>
        <h2 id="checkout-stage-title" ref={stageTitle} tabIndex={-1}>{stageHeading[stage]}</h2>
        <ol className={ui.steps} aria-label="Checkout progress">
          {steps.map((step, index) => <li key={step} aria-current={stage === step ? "step" : undefined}>
            <span>{index < steps.indexOf(stage) ? <Check size={13} aria-label="Complete" /> : index + 1}</span>{stepLabel[step]}
          </li>)}
        </ol>
      </header>
      <form className={ui.form} noValidate onSubmit={event => {
        if (stage === "travellers") next(event);
        else {
          event.preventDefault();
          if (stage === "baggage") showPayment();
          else pay();
        }
      }}>
        <div className={ui.body}>
          <section className={ui.fieldsPanel} aria-label={stepLabel[stage]}>
            {stage === "travellers" ? <CheckoutTravellers slots={slots} travellers={travellers} contact={contact}
              active={activeTraveller} passportThrough={passportThrough} validate={validate} error={error} onActive={setActiveTraveller}
              onChange={changeTraveller} onContact={(field, value) => { setError(""); setContact(current => ({ ...current, [field]: value })); }}
              onFill={fillTravellers} onReuse={reusableParty ? () => {
                setTravellers(reusableParty.travellers);
                setContact(reusableParty.contact);
                setActiveTraveller(null);
                setError("");
              } : undefined} />
            : stage === "baggage" ? <>
              <div className={ui.sectionHead}><h3>Checked baggage</h3></div>
              <p className={ui.muted}>{flightInfo?.bagAllowance}. Add up to two extra checked bags per traveller for {format(bagPrice)} each across your itinerary.</p>
              <div className={ui.bagList}>{slots.map((slot, index) => slot.flying && <label key={index}>
                <Luggage size={19} aria-hidden="true" />
                <span>{travellers[index].given} {travellers[index].family}</span>
                <select value={baggage[index] ?? 0} aria-label={`Extra bags for ${travellers[index].given} ${travellers[index].family}`}
                  onChange={event => { const count = Number(event.target.value); setBaggage(current => ({ ...current, [index]: count })); }}>
                  <option value="0">No extra bags</option><option value="1">1 extra bag</option><option value="2">2 extra bags</option>
                </select>
              </label>)}</div>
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
            {((error && stage !== "travellers") || expired) && <p className={ui.error} role="alert">{expired ? "This sample flight expired. Close checkout and refresh flight options to continue." : error}</p>}
            {submitting && <p className={ui.muted} role="status">Processing your test payment…</p>}
          </section>
          <aside className={ui.summary} aria-label="Trip and price summary">
            <p className={ui.kicker}>Trip summary</p>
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
              {bags > 0 && <div><dt>Extra checked baggage</dt><dd>{format(bagTotal)}</dd></div>}
              <div className={ui.due}><dt>Demo total</dt><dd>{due}</dd></div>
              {quote.separateCityTax !== undefined && <div><dt>Estimated tax at property</dt><dd>{format(quote.separateCityTax)}</dd></div>}
            </dl>
          </aside>
        </div>
        <footer className={ui.footer}>
          <p><LockKeyhole size={15} aria-hidden="true" /> Test payment only. No real charge.</p>
          <div>
            {stage !== "travellers" && <button className="link-btn" type="button" disabled={submitting} onClick={() => { setError(""); setStage(stage === "payment" && flight ? "baggage" : "travellers"); }}><ArrowLeft size={16} /> Back</button>}
            <button className="btn-dark sm" type="submit" disabled={submitting || expired}>
              {submitting ? <><LoaderCircle className={ui.spinner} size={17} /> Processing…</> : stage === "payment" ? `Pay ${due} · Demo` : <>{stage === "travellers" && flight ? "Continue to luggage" : "Continue to payment"} <ArrowRight size={16} /></>}
            </button>
          </div>
        </footer>
      </form>
    </>}
  </dialog>;
}
