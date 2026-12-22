"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { BookingReview } from "@/components/conversation/BookingReview";
import { DemoHotelBooking } from "@/components/conversation/DemoHotelBooking";
import { useCurrency } from "@/components/CurrencyProvider";
import { demoCheckoutKey } from "@/lib/demo-booking";
import type { Flight, Stay, TripQuery } from "@/lib/demo";
import { ArrowLeft } from "lucide-react";
import hotelStyles from "@/components/conversation/DemoHotelBooking.module.css";
import styles from "./checkout.module.css";

type Selection = { flight?: Flight; query: TripQuery; stay?: Stay; stayQuery?: TripQuery; chatId: string; expiresAt: number };

export function CheckoutClient({ id, onReturn, embedded = false }: { id: string; onReturn?: () => void; embedded?: boolean }) {
  const { format } = useCurrency();
  const [selection, setSelection] = useState<Selection | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [expired, setExpired] = useState(false);

  useEffect(() => {
    let data: Selection | null = null;
    try {
      const saved = JSON.parse(sessionStorage.getItem("mylz-checkout-" + id) ?? "null");
      if ((saved?.flight || saved?.stay) && saved.query && typeof saved.chatId === "string") data = saved;
    } catch { /* The trip may still be available in chat. */ }
    setSelection(data);
    setLoaded(true);
    if (!data) return;
    const expiresAt = data.expiresAt;
    const update = () => setExpired(expiresAt <= Date.now());
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [id]);

  const hotelQuery = selection?.stayQuery ?? (selection?.query.kind === "hotel" ? selection.query : null);
  const chatHref = selection ? "/chat/" + encodeURIComponent(selection.chatId) : "/chat?new=1";
  const returnToChat = () => onReturn ? onReturn() : window.location.assign(chatHref);

  const stay = selection?.stay;
  if (!selection?.flight && stay?.booking && hotelQuery?.returnDate) {
    const checkoutKey = demoCheckoutKey(id, stay, hotelQuery);
    return <main className={hotelStyles.page}><div className={hotelStyles.content}>
      <Link className={hotelStyles.back} href={chatHref}><ArrowLeft size={15} aria-hidden="true" /> Back to your trip</Link>
      <DemoHotelBooking key={checkoutKey} stay={{ ...stay, booking: stay.booking }}
        query={{ ...hotelQuery, returnDate: hotelQuery.returnDate }} checkoutKey={checkoutKey} chatHref={chatHref}/>
    </div></main>;
  }

  return (
    <section className={styles.page + (embedded ? " " + styles.embedded : "")}>
      {!loaded ? <p role="status">Loading your trip…</p> : selection ? <>
        <Link className={styles.back} href={chatHref}>Back to your conversation</Link>
        <BookingReview {...selection} hotelQuery={hotelQuery} format={format} expired={expired} onEdit={returnToChat}/>
      </> : <div className={styles.empty}>
        <h1>Your trip review</h1>
        <p>This selection isn’t available in this browser. Return to chat to find your options.</p>
        <Link className="btn-dark" href="/chat?new=1">Open trip chat</Link>
      </div>}
    </section>
  );
}
