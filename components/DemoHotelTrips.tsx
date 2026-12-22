"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Check } from "lucide-react";
import { fmtLong, fmtShort } from "@/lib/dates";
import { demoPaymentLabels, getDemoHotelTrip, listDemoHotelTrips, type DemoHotelTrip } from "@/lib/demo-booking";
import { DemoHotelPhoto } from "./DemoHotelPhoto";
import ui from "./conversation/DemoHotelBooking.module.css";

function Status() {
  return <span className={ui.status}><Check size={13} aria-hidden="true" /> Demo confirmed</span>;
}

function Hotel({ trip }: { trip: DemoHotelTrip }) {
  return <div className={ui.property}>
    <DemoHotelPhoto src={trip.hotel.photo} />
    <div><h2>{trip.hotel.name}</h2><p>{trip.hotel.address}</p></div>
  </div>;
}

function TripDetails({ trip, confirmation }: { trip: DemoHotelTrip; confirmation: boolean }) {
  const { stay, payment } = trip;
  const fullDate = (date: string) => fmtLong(date) + " " + date.slice(0, 4);
  return <>
    <header className={ui.hero}>
      <div className={ui.heroTop}>
        <Status />
        <span className={ui.reference}>Reference <strong>{trip.reference}</strong></span>
      </div>
      <h1>{confirmation ? "Thank you. Your demo stay is confirmed." : trip.hotel.name}</h1>
      <p>{confirmation ? "Your booking is saved in My Trips on this browser." : `${fmtShort(stay.checkIn)} – ${fmtShort(stay.checkOut)} ${stay.checkOut.slice(0, 4)}`}</p>
    </header>
    <div className={ui.layout}>
      <section className={ui.panel} aria-label="Hotel and stay details">
        <Hotel trip={trip} />
        <dl className={ui.details}>
          <div><dt>Check-in</dt><dd>{fullDate(stay.checkIn)}</dd></div>
          <div><dt>Check-out</dt><dd>{fullDate(stay.checkOut)}</dd></div>
          <div><dt>Room & rate</dt><dd>{stay.room} · {stay.rate}</dd></div>
          <div><dt>Guests</dt><dd>{stay.guests} · {stay.rooms} {stay.rooms === 1 ? "room" : "rooms"}</dd></div>
          <div><dt>Lead guest</dt><dd>{trip.leadGuest}</dd></div>
        </dl>
        <details className={ui.policy}><summary>Cancellation policy</summary><p>{stay.cancellation}</p></details>
      </section>
      <section className={ui.panel} aria-label="Payment summary">
        <h2>Payment summary</h2>
        <p className={ui.muted}>{demoPaymentLabels[payment.method]} · {payment.currency}</p>
        <dl className={ui.price}>
          <div><dt>Room total</dt><dd>{payment.roomTotal}</dd></div>
          <div><dt>Booking fees</dt><dd>{payment.fees}</dd></div>
          <div className={ui.total}><dt>Demo amount paid</dt><dd>{payment.total}</dd></div>
          <div><dt>Estimated city tax at hotel</dt><dd>{payment.cityTax}</dd></div>
        </dl>
        <p className={ui.disclaimer}>This is a demo receipt. No charge or hotel reservation was made.</p>
      </section>
    </div>
    {confirmation && <div className={ui.actions}><Link className="btn-dark" href="/my-trips">View in My Trips</Link></div>}
  </>;
}

export function DemoHotelTrips({ reference, confirmation = false }: { reference?: string; confirmation?: boolean }) {
  const [data, setData] = useState<{ trips: DemoHotelTrip[]; unavailable: boolean } | null>(null);
  useEffect(() => {
    const load = () => {
      try {
        if (reference) {
          const booking = getDemoHotelTrip(localStorage, reference);
          setData({ trips: booking ? [booking] : [], unavailable: false });
        } else {
          setData({ trips: listDemoHotelTrips(localStorage), unavailable: false });
        }
      } catch {
        setData({ trips: [], unavailable: true });
      }
    };
    load();
    window.addEventListener("storage", load);
    return () => window.removeEventListener("storage", load);
  }, [reference]);

  const trip = data?.trips[0];
  return <main className={ui.page}><div className={ui.content}>
    {reference && !confirmation && <Link href="/my-trips" className={ui.back}><ArrowLeft size={15} aria-hidden="true" /> My Trips</Link>}
    {!data ? <p role="status">Loading {reference ? "booking" : "trips"}…</p> : data.unavailable || (reference && !trip) ? (
      <section className={ui.panel}>
        <h1>{data.unavailable ? "Browser storage is unavailable" : "Booking unavailable"}</h1>
        <p className={ui.muted}>Demo bookings are available in the browser used to create them.</p>
        {reference && <Link className="btn-outline sm" href="/my-trips">Go to My Trips</Link>}
      </section>
    ) : reference && trip ? <TripDetails trip={trip} confirmation={confirmation} /> : <>
      <header className={ui.pageHeading}>
        <h1>My Trips</h1>
        <p className={ui.muted}>Demo hotel bookings saved in this browser.</p>
      </header>
      {data.trips.length ? <div className={ui.tripList}>{data.trips.map(booking => (
        <article className={`${ui.panel} ${ui.tripCard}`} key={booking.reference}>
          <div>
            <Hotel trip={booking} />
            <p className={ui.muted}>{fmtShort(booking.stay.checkIn)} – {fmtShort(booking.stay.checkOut)} {booking.stay.checkOut.slice(0, 4)} · {booking.payment.total}</p>
            <Status />
          </div>
          <Link className="btn-outline sm" href={"/my-trips/" + booking.reference} aria-label={`View booking at ${booking.hotel.name}`}>View booking</Link>
        </article>
      ))}</div> : <section className={ui.panel}>
        <h2>No demo bookings yet</h2><p className={ui.muted}>Choose a hotel room in chat to try the booking flow.</p>
        <Link className="btn-dark sm" href="/chat?new=1">Find a stay</Link>
      </section>}
    </>}
  </div></main>;
}
