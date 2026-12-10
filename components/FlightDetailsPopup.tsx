"use client";

import { createPortal } from 'react-dom';
import { X, Plane, Luggage, Briefcase } from "lucide-react";
import { fmtDuration, fmtLong, fmtShort } from "@/lib/dates";
import { type Flight, type TripQuery, travellersText } from "@/lib/demo";
import ui from "./FlightDetailsPopup.module.css";
import sidebar from "./DetailsSidebar.module.css";

export function FlightDetailsPopup({flight:f,query:q,format,selected,expired,onClose,onSelect}:{flight:Flight;query:TripQuery;format:(n:number)=>string;selected:boolean;expired:boolean;onClose:()=>void;onSelect:()=>void}) {
  return createPortal(<div className={sidebar.overlay} onMouseDown={e=>{if(e.target===e.currentTarget)onClose();}}>
    <section className={sidebar.drawer} role="dialog" aria-modal="true" aria-labelledby="flight-dialog-title" data-flight-dialog tabIndex={-1}>
      <header className={`${sidebar.header} ${ui.header}`}><div><h2 id="flight-dialog-title">Flight details</h2><p>{f.fromCity} → {f.toCity} · {fmtShort(f.depDate)}</p></div><button type="button" className={sidebar.close} aria-label="Close flight details" onClick={onClose}><X size={20}/></button></header>
      <div className={sidebar.body}>
        <div className={ui.overview}><div><strong>{f.airline}</strong><span>{f.flightNo} · {f.cabin}</span></div><span>{f.stops ? `${f.stops} stop${f.stops===1?"":"s"}` : "Nonstop"} · {fmtDuration(f.durationMin)}</span></div>
        <div className={ui.timeline}>
          <div><strong>{f.depTime}</strong><div><b>{f.fromCode} <span>({f.fromCity})</span></b><small>{fmtLong(f.depDate)}</small></div></div>
          <p><Plane size={15}/>{fmtDuration(f.durationMin)} · {f.stops ? `${f.stops} stop${f.stops===1?"":"s"}` : "Direct flight"}</p>
          <div><strong>{f.arrTime}</strong><div><b>{f.toCode} <span>({f.toCity})</span></b><small>{fmtLong(f.arrDate)}</small></div></div>
        </div>
        {f.onward&&<p className={ui.note}>Onward: {f.onward.fromCode} → {f.onward.toCode} · {fmtLong(f.onward.depDate)} · {f.onward.depTime}–{f.onward.arrTime} · {f.onward.airline}</p>}
        {q.tripType==="return"&&q.returnDate&&<p className={ui.note}>Return on {fmtLong(q.returnDate)} is included.</p>}
        <div className={ui.baggage}><span><Briefcase size={17}/>{f.carryOn} cabin bag{f.carryOn===1?"":"s"}</span><span><Luggage size={17}/>{f.checked} checked bag{f.checked===1?"":"s"}</span></div>
        <details className={ui.more} open><summary>Fare details and conditions</summary><dl><div><dt>Changes</dt><dd>{f.changeFeeGBP===null?"Not allowed":`${format(f.changeFeeGBP)} fee + fare difference`}</dd></div><div><dt>Refunds</dt><dd>{f.refundable?"Allowed under fare conditions":"Not allowed"}</dd></div><div><dt>Estimated emissions</dt><dd>{f.co2Kg} kg CO₂e</dd></div></dl><p className={ui.note}>Sample fare. Verify airline terms before a real booking. No payment is taken in this preview.</p></details>
      </div>
      <footer className={`${sidebar.footer} ${ui.footer}`}><div><strong>{format(f.priceGBP)}</strong><small>{q.tripType==="return"?"Return":"One way"} · {travellersText(q)} · incl. taxes</small></div><button type="button" className="btn-dark" disabled={expired} onClick={onSelect}>{expired?"Fare expired":selected?"Remove from cart":"Add to cart"}<Plane size={16}/></button></footer>
    </section>
  </div>,document.body);
}
