"use client";
import { useEffect, useRef, useState } from "react";
import { type Flight, type Stay, type TripQuery, travellersText } from "@/lib/demo";
import { fmtShort, toISO } from "@/lib/dates";

type Props={flight?:Flight;stay?:Stay;query:TripQuery;hotelQuery:TripQuery|null;format:(n:number)=>string;expired:boolean;onEdit:()=>void};
export function BookingReview({flight,stay,query,hotelQuery,format,expired,onEdit}:Props) {
 const [stage,setStage]=useState<'travellers'|'review'>('travellers');
 const [travellers,setTravellers]=useState<{given:string;family:string;dob:string}[]>([]);
 const [contact,setContact]=useState({email:'',phone:''});
 const [error,setError]=useState('');
 const heading=useRef<HTMLHeadingElement>(null);
 const signature=JSON.stringify([flight,stay,query,hotelQuery]);
 useEffect(()=>{setStage('travellers');setError('');},[signature]);
 useEffect(()=>{heading.current?.focus();},[stage]);
 const q=flight?query:hotelQuery??query;
 const count=q.adults+q.children;
 const total=(flight?.priceGBP??0)+(stay?stay.pricePerNightGBP*stay.nights:0);
 const localTax=stay?.booking?.cityTaxGBP;
 return <section className="commerce-panel commerce-booking" aria-label="Review trip in conversation">
 <span className="commerce-eyebrow">{stage==='travellers'?'01 · TRAVELLER DETAILS':'02 · FINAL REVIEW'} · PREVIEW</span><h3 ref={heading} tabIndex={-1}>{stage==='travellers'?'Make the journey yours.':'Your trip, ready to review.'}</h3>
 <p>Interactive prototype · use fictional details. No reservation, payment or supplier hold is created. Details remain in this page’s memory and are not sent or saved.</p>
 <div className="commerce-itinerary">
 {flight&&<div><strong>{flight.airline} · {flight.fromCode} → {flight.toCode}</strong><span>{fmtShort(flight.depDate)} · {flight.depTime}–{flight.arrTime} · {travellersText(query)}</span>{query.returnDate&&<span>Return: {fmtShort(query.returnDate)}</span>}</div>}
 {stay&&<div><strong>{stay.name}</strong><span>{hotelQuery&&`${fmtShort(hotelQuery.date)}–${fmtShort(hotelQuery.returnDate!)} · `}{stay.nights} nights · {hotelQuery&&travellersText(hotelQuery)}</span><span>{stay.booking?.roomName} · {stay.booking?.rateName}</span></div>}
 <button type="button" className="link-btn" onClick={onEdit}>Edit selections</button>
 </div>
 <details className="commerce-breakdown" open><summary>Sample price breakdown</summary><dl>{flight&&<div><dt>Flights · all travellers</dt><dd>{format(flight.priceGBP)}</dd></div>}{stay&&<div><dt>Stay · {stay.nights} nights</dt><dd>{format(stay.pricePerNightGBP*stay.nights)}</dd></div>}<div><dt>Taxes and supplier charges</dt><dd>Included in sample prices; live breakdown unavailable</dd></div><div><dt>Additional booking charges</dt><dd>Not available until a provider is connected</dd></div><div><dt>Illustrative subtotal</dt><dd><strong>{format(total)}</strong></dd></div>{localTax!==undefined&&<div><dt>Estimated city tax · separate at hotel</dt><dd>{format(localTax)}</dd></div>}</dl><small>This is not a payable quote. Actual availability, taxes and fees require supplier validation.</small></details>
 {stage==='travellers'?<form onSubmit={e=>{e.preventDefault();const form=new FormData(e.currentTarget);const people=Array.from({length:count},(_,i)=>({given:String(form.get(`given-${i}`)??'').trim(),family:String(form.get(`family-${i}`)??'').trim(),dob:String(form.get(`dob-${i}`)??'')}));if(people.some(p=>!p.given||!p.family||p.dob>=toISO(new Date()))){setError('Enter valid names and a date of birth before today.');return;}setTravellers(people);setContact({email:String(form.get('email')??''),phone:String(form.get('phone')??'')});setError('');setStage('review');}}>
 {Array.from({length:count},(_,i)=><fieldset key={i}><legend>{i<q.adults?'Adult':'Child'} {i<q.adults?i+1:i-q.adults+1}</legend><div className="commerce-fields"><label>Given name<input name={`given-${i}`} required maxLength={80} defaultValue={travellers[i]?.given} autoComplete="off"/></label><label>Family name<input name={`family-${i}`} required maxLength={80} defaultValue={travellers[i]?.family} autoComplete="off"/></label><label>Date of birth<input name={`dob-${i}`} required type="date" max={toISO(new Date())} defaultValue={travellers[i]?.dob}/></label></div></fieldset>)}
 <div className="commerce-fields"><label>Contact email<input name="email" type="email" required defaultValue={contact.email} autoComplete="off" placeholder="traveller@example.com"/></label><label>Phone with country code<input name="phone" type="tel" required minLength={7} maxLength={25} defaultValue={contact.phone} autoComplete="off"/></label></div>
 {error&&<p role="alert">{error}</p>}<button type="submit" className="btn-dark sm" disabled={expired}>Review details</button>
 </form>:<div><div className="commerce-itinerary">{travellers.map((p,i)=><div key={i}><strong>{p.given} {p.family}</strong><span>Date of birth: {p.dob}</span></div>)}<p>{contact.email} · {contact.phone}</p></div><button type="button" className="link-btn" onClick={()=>setStage('travellers')}>Edit traveller details</button><div className="commerce-unavailable" role="status"><strong>Live booking is not connected.</strong><p>No booking has been made. Availability, final pricing and payment cannot be verified here. Your selections remain in this conversation.</p><button className="btn-dark sm" type="button" disabled>Booking unavailable in preview</button></div></div>}
 {expired&&<p role="alert">The sample flight session expired. Refresh the options in chat before continuing.</p>}
 </section>;
}
