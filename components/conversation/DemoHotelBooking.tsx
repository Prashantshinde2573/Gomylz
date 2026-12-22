"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Check, CreditCard, LockKeyhole, Wallet } from "lucide-react";
import { fmtLong } from "@/lib/dates";
import { travellersText, type Stay, type TripQuery } from "@/lib/demo";
import {
  demoHotelQuote, demoPaymentLabels, getDemoHotelTrip, saveDemoHotelTrip, validDemoGuest,
  type DemoPaymentMethod,
} from "@/lib/demo-booking";
import { hotelInfo } from "@/lib/stays";
import { useCurrency } from "@/components/CurrencyProvider";
import { DemoHotelPhoto } from "@/components/DemoHotelPhoto";
import ui from "./DemoHotelBooking.module.css";

const demoGuest = { given: "Demo", family: "Guest", email: "demo.guest@example.com" };
const fields = [
  { name: "given", label: "First name", type: "text", required: true },
  { name: "family", label: "Last name", type: "text", required: true },
  { name: "email", label: "Email", type: "email", required: true },
  { name: "phone", label: "Phone (optional)", type: "tel", required: false },
] as const;
const methods = [
  { id: "card", icon: CreditCard, detail: "Simulate a card payment without entering card details." },
  { id: "wallet", icon: Wallet, detail: "Simulate a wallet payment without connecting an account." },
] as const;

type Props = {
  stay: Stay & { booking: NonNullable<Stay["booking"]> };
  query: TripQuery & { returnDate: string };
  checkoutKey: string;
  chatHref: string;
};

function fullDate(date: string) {
  return fmtLong(date) + " " + date.slice(0, 4);
}

export function DemoHotelBooking({ stay, query, checkoutKey, chatHref }: Props) {
  const router = useRouter();
  const { currency, format } = useCurrency();
  const [stage, setStage] = useState<"guests" | "payment">("guests");
  const [guest, setGuest] = useState({ given: "", family: "", email: "", phone: "" });
  const [method, setMethod] = useState<DemoPaymentMethod>("card");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [fillStatus, setFillStatus] = useState("");
  const [receipt, setReceipt] = useState<string | null | undefined>(undefined);
  const title = useRef<HTMLHeadingElement>(null);
  const submitting = useRef(false);

  useEffect(() => {
    try {
      const reference = sessionStorage.getItem(checkoutKey);
      setReceipt(reference ? getDemoHotelTrip(localStorage, reference)?.reference ?? null : null);
    } catch {
      setReceipt(null);
    }
  }, [checkoutKey]);

  useEffect(() => {
    if (receipt !== undefined) title.current?.focus();
  }, [stage, receipt]);

  const info = hotelInfo(stay, query);
  const quote = demoHotelQuote(stay, query);
  const { booking } = stay;
  const cancellation = booking.refundable && booking.cancelUntil
    ? `Free cancellation until ${fullDate(booking.cancelUntil)}. ${format(booking.cancellationFeeGBP)} fee after.`
    : "Non-refundable room rate.";
  const rooms = query.rooms ?? 1;

  function reviewPayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!validDemoGuest(guest)) {
      setError("Check your name, email and optional phone number.");
      return;
    }
    setError("");
    setStage("payment");
  }

  function confirm() {
    if (submitting.current || !validDemoGuest(guest)) return;
    submitting.current = true;
    setPending(true);
    setError("");
    try {
      const trip = saveDemoHotelTrip(localStorage, sessionStorage, checkoutKey, {
        hotel: { name: stay.name, address: info.address, photo: info.photos[0] },
        stay: {
          checkIn: query.date, checkOut: query.returnDate, guests: travellersText(query), rooms,
          room: booking.roomName, rate: booking.rateName, cancellation,
        },
        leadGuest: `${guest.given.trim()} ${guest.family.trim()}`,
        payment: {
          method, currency, roomTotal: format(quote.subtotal), fees: format(quote.fees),
          total: format(quote.checkoutTotal), cityTax: format(quote.cityTax),
        },
      });
      router.replace("/checkout/confirmation/" + trip.reference);
    } catch {
      submitting.current = false;
      setPending(false);
      setError("Your browser couldn’t save the demo booking. Check that browser storage is available and try again.");
    }
  }

  if (receipt === undefined) return <p role="status">Loading checkout…</p>;
  if (receipt) return <section className={ui.panel} aria-labelledby="already-confirmed">
    <h1 id="already-confirmed" ref={title} tabIndex={-1}>This demo stay is confirmed.</h1>
    <p>Reference {receipt}</p>
    <Link className="btn-dark sm" href={"/checkout/confirmation/" + receipt}>View confirmation</Link>
  </section>;

  return <section aria-labelledby="demo-checkout-title">
    <header className={ui.pageHeading}>
      <span className={ui.eyebrow}>Demo hotel checkout</span>
      <h1 id="demo-checkout-title">Book your stay</h1>
      <ol className={ui.steps} aria-label="Checkout progress">
        <li aria-current={stage === "guests" ? "step" : undefined}>
          <span>{stage === "payment" ? <Check size={13} aria-label="Complete" /> : 1}</span>Guest details
        </li>
        <li aria-current={stage === "payment" ? "step" : undefined}><span>2</span>Test payment</li>
        <li><span>3</span>Confirmation</li>
      </ol>
    </header>

    <div className={ui.layout}>
      <section className={ui.panel} aria-label={stage === "guests" ? "Guest details" : "Test payment"}>
        <div className={ui.header}>
          <h2 ref={title} tabIndex={-1}>{stage === "guests" ? "Who’s checking in?" : "Review and confirm"}</h2>
          {stage === "guests" && <button type="button" className={ui.demoFill} onClick={() => {
            setGuest(current => ({ ...current, ...demoGuest }));
            setError("");
            setFillStatus("Demo guest details filled.");
          }}>Demo Fill</button>}
        </div>

        {stage === "guests" ? <>
          <p className={ui.muted}>Use fictional details. Only the lead guest’s name is saved with the booking in this browser.</p>
          <span className="sr-only" role="status">{fillStatus}</span>
          <form onSubmit={reviewPayment}>
            <div className={ui.fields}>
              {fields.map(field => <label key={field.name}>{field.label}
                <input name={field.name} type={field.type} required={field.required}
                  maxLength={field.name === "email" ? 120 : 80} autoComplete="off" value={guest[field.name]}
                  onChange={event => {
                    const value = event.currentTarget.value;
                    setGuest(current => ({ ...current, [field.name]: value }));
                  }} />
              </label>)}
            </div>
            {error && <p role="alert" className={ui.error}>{error}</p>}
            <button type="submit" className={`btn-dark ${ui.primary}`}>Continue to test payment</button>
          </form>
        </> : <>
          <div className={ui.guestSummary}>
            <div><strong>{guest.given} {guest.family}</strong><span>{guest.email}</span></div>
            <button type="button" className="link-btn" disabled={pending} onClick={() => {
              setError("");
              setStage("guests");
            }}>Edit guest details</button>
          </div>
          <fieldset className={ui.methods} disabled={pending}>
            <legend>Test payment method</legend>
            {methods.map(({id, icon: Icon, detail}) => <label key={id}>
              <input type="radio" name="demo-payment" checked={method === id} onChange={() => setMethod(id)} />
              <Icon size={19} aria-hidden="true" />
              <span><strong>{demoPaymentLabels[id]}</strong><small>{detail}</small></span>
            </label>)}
          </fieldset>
          {error && <p role="alert" className={ui.error}>{error}</p>}
          <button type="button" className={`btn-dark ${ui.primary}`} disabled={pending} onClick={confirm}>
            {pending ? "Confirming…" : `Confirm demo booking · ${format(quote.checkoutTotal)}`}
          </button>
        </>}
        <p className={ui.disclaimer}><LockKeyhole size={14} aria-hidden="true" /> Demo only. No charge or hotel reservation is made.</p>
      </section>

      <aside className={`${ui.panel} ${ui.summary}`} aria-label="Stay and price summary">
        <div className={ui.property}>
          <DemoHotelPhoto src={info.photos[0]} />
          <div><h2>{stay.name}</h2><p>{info.address}</p></div>
        </div>
        <dl className={ui.details}>
          <div><dt>Check-in</dt><dd>{fullDate(query.date)}</dd></div>
          <div><dt>Check-out</dt><dd>{fullDate(query.returnDate)}</dd></div>
          <div><dt>Room & rate</dt><dd>{booking.roomName} · {booking.rateName}</dd></div>
          <div><dt>Guests</dt><dd>{travellersText(query)} · {rooms} {rooms === 1 ? "room" : "rooms"}</dd></div>
        </dl>
        <details className={ui.policy}><summary>Cancellation policy</summary><p>{cancellation}</p></details>
        <dl className={ui.price}>
          <div><dt>{format(quote.nightly)} × {quote.nights} {quote.nights === 1 ? "night" : "nights"}</dt><dd>{format(quote.subtotal)}</dd></div>
          <div><dt>Booking fees</dt><dd>{format(quote.fees)}</dd></div>
          <div className={ui.total}><dt>Demo checkout total</dt><dd>{format(quote.checkoutTotal)}</dd></div>
          <div><dt>Estimated city tax at hotel</dt><dd>{format(quote.cityTax)}</dd></div>
        </dl>
        <Link className="link-btn" href={chatHref}>Edit trip in chat</Link>
      </aside>
    </div>
  </section>;
}
