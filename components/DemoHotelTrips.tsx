"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, BedDouble, CalendarDays, Check, Luggage, Plane, Ticket, UsersRound } from "lucide-react";
import { fmtLong, fmtShort, toISO } from "@/lib/dates";
import { demoPaymentLabels, getDemoTrip, listDemoTrips, type DemoTrip } from "@/lib/demo-booking";
import ui from "./DemoTrips.module.css";

const fullDate = (date: string) => fmtLong(date) + " " + date.slice(0, 4);
const title = (trip: DemoTrip) => trip.hotel?.name ?? trip.flight?.destination;
const start = (trip: DemoTrip) => trip.flight?.legs[0].date ?? trip.stay!.checkIn;
const end = (trip: DemoTrip) => [trip.stay?.checkOut, trip.flight?.legs.at(-1)?.arrivalDate].filter(Boolean).sort().at(-1) ?? start(trip);
const typeLabel = (trip: DemoTrip) => trip.flight ? (trip.hotel ? "Flight + stay" : "Flight") : "Stay";
const dateRange = (trip: DemoTrip) => start(trip) === end(trip) ? fullDate(start(trip)) : `${fmtShort(start(trip))} – ${fmtShort(end(trip))} ${end(trip).slice(0, 4)}`;

function Status() {
  return <span className={ui.status}><Check size={13} aria-hidden="true" /> Demo confirmed</span>;
}

function TripDetails({ trip, confirmation }: { trip: DemoTrip; confirmation: boolean }) {
  const { flight, stay, hotel, payment } = trip;
  return <>
    <header className={ui.hero}>

      <div className={ui.heroBody}><Status />
        <h1>{confirmation ? "Your demo booking is confirmed." : title(trip)}</h1>
        <p>{dateRange(trip)} · {typeLabel(trip)}</p>
        <p className={ui.reference}>Reference <strong>{trip.reference}</strong></p>
        {confirmation && <Link className="btn-dark sm" href="/my-trips">View in My Trips</Link>}
      </div>
    </header>
    <div className={ui.detailsGrid}>
      <div className={ui.stack}>
        {flight && <section className={ui.panel} aria-label="Flight details">
          <h2><Plane size={21} aria-hidden="true" /> Your flight</h2>
          {flight.legs.map((leg, i) => <div key={i} className={ui.leg}>
            <strong>{leg.route}</strong><span>{leg.airline ?? flight.airline} · {leg.number} · {flight.cabin}</span>
            <span>{fullDate(leg.date)} · {leg.departure}–{leg.arrival}{leg.date !== leg.arrivalDate ? " (next day)" : ""} · local times</span>
          </div>)}
          <p className={ui.muted}>{flight.bagAllowance} · {flight.guests}</p>
          {Boolean(flight.extraBags) && <p className={ui.muted}>{flight.extraBags} extra checked {flight.extraBags === 1 ? "bag" : "bags"}</p>}
        </section>}
        {stay && hotel && <section className={ui.panel} aria-label="Stay details">
          <h2><BedDouble size={21} aria-hidden="true" /> Your stay</h2>
          <p className={ui.muted}>{hotel.name} · {hotel.address}</p>
          <dl className={ui.facts}>
            <div><dt>Check-in</dt><dd>{fullDate(stay.checkIn)}</dd></div>
            <div><dt>Check-out</dt><dd>{fullDate(stay.checkOut)}</dd></div>
            <div><dt>Room & rate</dt><dd>{stay.room} · {stay.rate}</dd></div>
            <div><dt>Guests</dt><dd>{stay.guests} · {stay.rooms} {stay.rooms === 1 ? "room" : "rooms"}</dd></div>
          </dl>
          <details className={ui.policy}><summary>Cancellation policy</summary><p>{stay.cancellation}</p></details>
        </section>}
        <section className={ui.panel} aria-label="Travellers">
          <h2><UsersRound size={21} aria-hidden="true" /> Travellers</h2>
          <ul className={ui.people}>{(trip.passengers ?? [trip.leadGuest]).map((person, i) => <li key={i}>{person}{i === 0 && <small>Lead traveller</small>}</li>)}</ul>
        </section>
      </div>
      <section className={ui.panel} aria-label="Payment summary">
        <h2><Ticket size={21} aria-hidden="true" /> Payment summary</h2>
        <p className={ui.muted}>{demoPaymentLabels[payment.method]} · {payment.currency}</p>
        <dl className={ui.price}>
          {flight && <div><dt>Flights</dt><dd>{payment.flightTotal}</dd></div>}
          {stay && <div><dt>Stay</dt><dd>{payment.roomTotal}</dd></div>}
          {payment.baggage && <div><dt>Extra checked baggage</dt><dd>{payment.baggage}</dd></div>}
          <div><dt>Booking fees</dt><dd>{payment.fees}</dd></div>
          <div><dt>Demo amount paid</dt><dd>{payment.total}</dd></div>
          {stay && <div><dt>Estimated tax at property</dt><dd>{payment.cityTax}</dd></div>}
        </dl>
        <p className={ui.note}>Demo receipt. No real charge or reservation.</p>
      </section>
    </div>
  </>;
}

function TripCard({ trip, featured = false }: { trip: DemoTrip; featured?: boolean }) {
  const Icon = trip.flight ? Plane : BedDouble;
  return <article className={`${ui.tripCard}${featured ? " " + ui.featured : ""}`}>
    <div className={ui.cardBody}>
      <div className={ui.cardTop}>
        <span className={ui.kicker}>{typeLabel(trip)}</span>
        <Status />
      </div>
      <h2>{title(trip)}</h2>
      {trip.flight && <p className={ui.route}>{trip.flight.route}</p>}
      {featured && trip.hotel && <p className={ui.route}>{trip.hotel.address}</p>}
      <div className={ui.tripFacts}>
        <p><CalendarDays size={16} aria-hidden="true" /> {dateRange(trip)}</p>
        <p><UsersRound size={16} aria-hidden="true" /> {trip.flight?.guests ?? trip.stay?.guests}</p>
      </div>
      <div className={ui.cardFooter}>
        <div><small>Demo amount paid</small><strong>{trip.payment.total}</strong></div>
        <Link className={ui.bookingLink} href={"/my-trips/" + trip.reference} aria-label={`View booking for ${title(trip)}, ${trip.reference}`}>
          View booking <ArrowRight size={16} aria-hidden="true" />
        </Link>
      </div>
    </div>
    <div className={ui.tripIcon} aria-hidden="true"><Icon size={23} strokeWidth={1.7} /></div>
  </article>;
}

export function DemoHotelTrips({ reference, confirmation = false }: { reference?: string; confirmation?: boolean }) {
  const [data, setData] = useState<{ trips: DemoTrip[]; unavailable: boolean } | null>(null);
  const [past, setPast] = useState(false);
  useEffect(() => {
    function load() {
      try {
        if (reference) {
          const booking = getDemoTrip(localStorage, reference);
          setData({ trips: booking ? [booking] : [], unavailable: false });
        } else setData({ trips: listDemoTrips(localStorage), unavailable: false });
      } catch {
        setData({ trips: [], unavailable: true });
      }
    }
    load();
    window.addEventListener("storage", load);
    return () => window.removeEventListener("storage", load);
  }, [reference]);

  const trip = data?.trips[0];
  const today = toISO(new Date());
  const upcoming = data?.trips.filter(booking => end(booking) >= today) ?? [];
  const previous = data?.trips.filter(booking => end(booking) < today) ?? [];
  const visible = past ? previous : [...upcoming].sort((a, b) => start(a).localeCompare(start(b)));

  return <main className={ui.page}><div className={ui.content}>
    {reference && !confirmation && <Link href="/my-trips" className={ui.back}><ArrowLeft size={16} aria-hidden="true" /> My Trips</Link>}
    {!data ? <div className={ui.loading} role="status">Loading {reference ? "booking" : "trips"}…</div> : data.unavailable || (reference && !trip) ? (
      <section className={ui.panel}>
        <h1>{data.unavailable ? "Browser storage is unavailable" : "Booking unavailable"}</h1>
        <p className={ui.muted}>Open demo bookings in the browser you used to create them.</p>
        {reference && <Link className="btn-outline sm" href="/my-trips">Go to My Trips</Link>}
      </section>
    ) : reference && trip ? <TripDetails trip={trip} confirmation={confirmation} /> : <>
      <header className={ui.masthead}>
        <div>
          <h1>My Trips</h1>
          <p>Flight and stay details, booking references and demo receipts.</p>
        </div>
        <Link className={`btn-dark sm ${ui.plan}`} href="/chat?new=1">Plan a new trip <ArrowRight size={17} aria-hidden="true" /></Link>
      </header>
      <div className={ui.filters} role="group" aria-label="Trip dates">
        <button type="button" aria-pressed={!past} onClick={() => setPast(false)}>Upcoming <span>{upcoming.length}</span></button>
        <button type="button" aria-pressed={past} onClick={() => setPast(true)}>Past <span>{previous.length}</span></button>
      </div>
      {visible.length ? past ? (
        <div className={ui.tripGrid}>{visible.map(booking => <TripCard key={booking.reference} trip={booking} />)}</div>
      ) : <>
        <section className={ui.nextTrip} aria-labelledby="next-trip-label">
          <h2 id="next-trip-label" className={ui.sectionLabel}>Next trip</h2>
          <TripCard trip={visible[0]} featured />
        </section>
        {visible.length > 1 && <section aria-labelledby="other-trips-label" className={ui.otherTrips}>
          <h2 id="other-trips-label" className={ui.sectionLabel}>More upcoming trips</h2>
          <div className={ui.tripGrid}>{visible.slice(1).map(booking => <TripCard key={booking.reference} trip={booking} />)}</div>
        </section>}
      </> : <section className={`${ui.panel} ${ui.empty}`}><Luggage size={30} aria-hidden="true" />
        <h2>{past ? "No past trips yet" : "No upcoming trips yet"}</h2>
        <p>{past ? "Completed travel dates will appear here." : "Select a flight or stay in chat to make your first demo booking."}</p>
      </section>}
    </>}
  </div></main>;
}
