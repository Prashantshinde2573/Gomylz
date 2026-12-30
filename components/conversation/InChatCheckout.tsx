"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, BedDouble, Check, CreditCard, LoaderCircle, LockKeyhole, Luggage, Plane, Wallet, X } from "lucide-react";
import Link from "next/link";
import { DESTINATION_PHOTOS } from "@/lib/assets";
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
type CheckoutStage = "travellers" | "payment";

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
    try {
      const reference = sessionStorage.getItem(checkoutKey);
      if (reference) setReceipt(getDemoTrip(localStorage, reference));
    } catch { /* Saving will report any browser-storage error. */ }
    const hold = flight ? window.setTimeout(() => setExpired(true), Math.max(0, expiresAt - Date.now())) : undefined;
    return () => {
      window.clearTimeout(timer.current);
      window.clearTimeout(hold);

    };
  }, [checkoutKey, expiresAt, flight]);

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (receipt) element.showModal();
    else {
      element.show();
      const pane = element.closest<HTMLElement>(".chat-transcript");
      if (pane) {
        pane.scrollTop += element.getBoundingClientRect().top - pane.getBoundingClientRect().top - 12;
      }
    }
    stageTitle.current?.focus({ preventScroll: true });
    return () => element.close();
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
  const steps: CheckoutStage[] = ["travellers", "payment"];
  const stepLabel = { travellers: "Travellers", payment: "Payment" };
  const stageHeading = { travellers: flight ? "Who’s flying?" : "Who’s checking in?", payment: "Review and pay" };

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
    setContact({ email: "alex@example.com", phone: "+1 202 555 0142" });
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
    showPayment();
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
        setError("Card declined. Try again or choose your wallet.");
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
        setError("This browser couldn’t save your itinerary. Check that browser storage is available, then try again.");
        return;
      }
      setReceipt(saved);
      if (!existing) onConfirmed(saved);
    }, 850);
  }

  return <dialog data-lenis-prevent="" ref={dialog} data-inline-checkout={!receipt} className={`${ui.dialog} ${receipt ? ui.confirmation : ""}`} aria-labelledby="checkout-stage-title" onCancel={event => {
    event.preventDefault();
    if (!submitting) onClose();
  }}>
    <button type="button" className={ui.close} aria-label={receipt ? "Close confirmation" : "Close checkout"} disabled={submitting} onClick={onClose}><X size={21} /></button>
    {receipt ? <div className={ui.thankYou}>
      <div className={ui.successHero}>
        <img alt="" src={receipt.hotel?.photo || DESTINATION_PHOTOS[flightQuery?.onward?.to.code ?? flightQuery?.to.code ?? ""] || "/images/chat/flight-at-sunset.webp"}/>
        <div>
          <span className={ui.successIcon}><Check size={15} strokeWidth={2.5} aria-hidden="true"/>Saved to My Trips</span>
          <h2 id="checkout-stage-title" ref={stageTitle} tabIndex={-1}>Thank you{receipt.leadGuest.trim() && !/^demo\b/i.test(receipt.leadGuest) ? `, ${receipt.leadGuest.trim().split(/\s+/)[0]}` : ""}!</h2>
          <p>Your {place ? `trip to ${place}` : "itinerary"} is saved.</p>
        </div>
      </div>
      <div className={ui.receipt}>
        <div className={ui.receiptItems}>
          {receipt.flight && <div className={ui.receiptItem}><Plane size={18} aria-hidden="true" /><div><strong>{receipt.flight.route}</strong><span>{receipt.flight.cabin} · {receipt.flight.guests}</span>{receipt.flight.legs.map((leg,i)=><span key={i}>{leg.airline} · {fmtLong(leg.date)} · {leg.departure}–{leg.arrival}</span>)}<span>{receipt.flight.bagAllowance}</span></div></div>}
          {receipt.hotel && receipt.stay && <div className={ui.receiptItem}><BedDouble size={18} aria-hidden="true" /><div><strong>{receipt.hotel.name}</strong><span>{receipt.stay.room} · {receipt.stay.rate}</span><span>{fmtLong(receipt.stay.checkIn)} – {fmtLong(receipt.stay.checkOut)}</span></div></div>}
        </div>
        <dl className={ui.receiptMeta}>
          <div><dt>Booking reference</dt><dd>{receipt.reference}</dd></div>
          <div><dt>Payment preview</dt><dd>{receipt.payment.total}</dd></div>
        </dl>
      </div>
      <div className={ui.receiptLink}><Link href="/my-trips">View in My Trips <ArrowRight size={15}/></Link></div>
      <div className={ui.successActions}>
        <button type="button" className="btn-dark sm" onClick={onNewChat}>Start New Chat <ArrowRight size={16} /></button>
        <button type="button" className="btn-outline sm" onClick={onExplore}>Explore More</button>
      </div>
    </div> : <>
      <header className={ui.header}>
        <p className={ui.kicker}>Checkout <span>{steps.indexOf(stage)+1} / {steps.length}</span></p>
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
          pay();
        }
      }}>
        {stage === "payment" && <p className={ui.reviewLine}>Your trip to <strong>{place}</strong> comes to <strong>{due}</strong> for {slots.length} {slots.length === 1 ? "traveller" : "travellers"}. Review the details before confirming.</p>}
        <div className={ui.body} data-payment={stage === "payment"}>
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
            : <>
              <div className={ui.guestSummary}><div><span>Lead traveller</span><strong>{travellers[0].given} {travellers[0].family}</strong></div><button type="button" className="link-btn" disabled={submitting} onClick={() => { setError(""); setStage("travellers"); }}>Edit details</button></div>
              <p className={ui.muted}>{contact.email}</p>
              {flight && <details className={ui.extras}>
                <summary><Luggage size={17}/> {bags ? `${bags} extra bags · ${format(bagTotal)}` : "Add checked luggage"} <span>+</span></summary>
                <p className={ui.muted}>{flightInfo?.bagAllowance}. Add up to two extra checked bags per traveller for {format(bagPrice)} each across your itinerary.</p>
              <div className={ui.bagList}>{slots.map((slot, index) => slot.flying && <label key={index}>
                <Luggage size={19} aria-hidden="true" />
                <span>{travellers[index].given} {travellers[index].family}</span>
                <select value={baggage[index] ?? 0} aria-label={`Extra bags for ${travellers[index].given} ${travellers[index].family}`}
                  onChange={event => { const count = Number(event.target.value); setBaggage(current => ({ ...current, [index]: count })); }}>
                  <option value="0">No extra bags</option><option value="1">1 extra bag</option><option value="2">2 extra bags</option>
                </select>
              </label>)}</div>
            </details>}
              <fieldset className={ui.methods} disabled={submitting}>
                <legend>How would you like to pay?</legend>
                {(["card", "wallet"] as const).map(id => <label key={id}>
                  <input type="radio" name="demo-payment" checked={method === id} onChange={() => { setMethod(id); setError(""); }} />
                  {id === "card" ? <CreditCard size={21} aria-hidden="true" /> : <Wallet size={21} aria-hidden="true" />}
                  <span><strong>{demoPaymentLabels[id]}</strong><small>{id === "card" ? "Visa ending in 4242" : "Travel wallet"}</small></span>
                </label>)}
              </fieldset>
              {method === "card" && <details className={ui.scenario}><summary>Payment troubleshooting</summary>
                <label><input type="checkbox" checked={scenario === "decline"} disabled={submitting} onChange={event => setScenario(event.currentTarget.checked ? "decline" : "approve")} /> Decline the next card payment</label>
              </details>}
            </>}
            {((error && stage !== "travellers") || expired) && <p className={ui.error} role="alert">{expired ? "This sample flight expired. Close checkout and refresh flight options to continue." : error}</p>}
            {submitting && <p className={ui.muted} role="status">Processing…</p>}
          </section>
          <aside className={ui.summary} aria-label="Trip and price summary">
            <p className={ui.kicker}>Your itinerary</p>
            <h3>{place ?? "Trip summary"}</h3>
            {flightInfo && <>
              <p className={ui.party}>{flightInfo.cabin} · {flightInfo.guests}</p>
              {legs.map(leg => <section className={ui.flightLeg} key={leg.flightNo + leg.depDate}>
                <div className={ui.carrier}>{leg.airline} · {leg.flightNo}</div>
                <div className={ui.schedule}>
                  <div><strong>{leg.fromCode}</strong><time>{leg.depTime}</time><small>{fmtLong(leg.depDate)}</small></div>
                  <div className={ui.routeLine} aria-hidden="true"><i/><Plane size={16}/><i/></div>
                  <div><strong>{leg.toCode}</strong><time>{leg.arrTime}</time><small>{fmtLong(leg.arrDate)}</small></div>
                </div>
              </section>)}
              <p className={ui.allowance}><Luggage size={15} aria-hidden="true"/>{flightInfo.bagAllowance}</p>
              {flightQuery?.returnDate && !legs.some(leg => leg.depDate === flightQuery.returnDate) && <p className={ui.fareRules}>Outbound only · no return flight in this selection</p>}
            </>}
            {stay && hotelQuery && <div className={ui.segment}><BedDouble size={19} aria-hidden="true" /><div><strong>{stay.name}</strong><span>{booking?.roomName} · {booking?.rateName}</span><span>{fmtLong(hotelQuery.date)} to {hotelQuery.returnDate && fmtLong(hotelQuery.returnDate)} · {stay.nights} {stay.nights === 1 ? "night" : "nights"}</span><span>{travellersText(hotelQuery)} · {hotelQuery.rooms ?? 1} {(hotelQuery.rooms ?? 1) === 1 ? "room" : "rooms"}</span></div></div>}
            {booking && <details className={ui.policy}><summary>Cancellation terms</summary>
              <p>{booking.refundable && booking.cancelUntil ? `Cancel free until ${fullDate(booking.cancelUntil)}. ${format(booking.cancellationFeeGBP)} after that.` : "Non-refundable rate."}</p>
            </details>}
            {flight && <p className={ui.fareRules}>{flight.refundable ? "Refundable" : "Non-refundable"} · {flight.changeFeeGBP === null ? "Changes not allowed" : flight.changeFeeGBP === 0 ? "No change fee. Fare difference applies." : `Changes from ${format(flight.changeFeeGBP)} plus fare difference`}</p>}
            <dl className={ui.summaryPrice}>
              {flight && <div><dt>Flights</dt><dd>{format(quote.flightTotal)}</dd></div>}
              {stay && <div><dt>Stay</dt><dd>{format(quote.stayTotal)}</dd></div>}
              {bags > 0 && <div><dt>Extra checked baggage</dt><dd>{format(bagTotal)}</dd></div>}
              <div className={ui.due}><dt>Total</dt><dd>{due}</dd></div>
              {quote.separateCityTax !== undefined && <div><dt>Estimated tax at property</dt><dd>{format(quote.separateCityTax)}</dd></div>}
            </dl>
          </aside>
        </div>
        <footer className={ui.footer}>
          <p><LockKeyhole size={15} aria-hidden="true" /> Practice checkout · No charge or reservation will be made.</p>
          <div>
            {stage !== "travellers" && <button className="link-btn" type="button" disabled={submitting} onClick={() => { setError(""); setStage("travellers"); }}><ArrowLeft size={16} /> Back</button>}
            <button className="btn-dark sm" type="submit" disabled={submitting || expired}>
              {submitting ? <><LoaderCircle className={ui.spinner} size={17} /> Processing…</> : stage === "payment" ? `Confirm & pay ${due}` : <>{"Review and pay"} <ArrowRight size={16} /></>}
            </button>
          </div>
        </footer>
      </form>
    </>}
  </dialog>;
}
