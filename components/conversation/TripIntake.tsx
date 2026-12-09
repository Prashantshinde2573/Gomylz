"use client";
import { useState } from "react";
import { CITIES, cityRef, cityForPlace } from "@/lib/airports";
import { type TripQuery, travellersText } from "@/lib/demo";
import { toISO, addDays } from "@/lib/dates";
export type IntakeRequest = { prompt: string; seed: TripQuery; originMissing: boolean; datesMissing: boolean; travellersMissing: boolean };
export function TripIntake({ request, onSubmit, onCancel }: { request: IntakeRequest; onSubmit: (q: TripQuery) => void; onCancel: () => void }) {
 const { seed } = request;
 const [origin,setOrigin]=useState(request.originMissing?"":seed.from?.cityCode??"");
 const [date,setDate]=useState(request.datesMissing?"":seed.date);
 const [end,setEnd]=useState(request.datesMissing?"":seed.returnDate??"");
 const [adults,setAdults]=useState(request.travellersMissing?"":String(seed.adults));
 const [children,setChildren]=useState(seed.children);
 const hotel=seed.kind==='hotel';
 const returning=seed.tripType==='return'||seed.kind==='trip'||hotel;
 const [error,setError]=useState("");
 return <form className="commerce-panel commerce-intake" onSubmit={e=>{
  e.preventDefault();
  const fields=new FormData(e.currentTarget);
  const date=String(fields.get("departure")??"");
  const end=String(fields.get("return")??"");
  const adults=Number(fields.get("adults"));
  const children=Number(fields.get("children"));
  const from=cityForPlace(String(fields.get("origin")??""));const today=toISO(new Date());
  if(!hotel&&(!from||from.code===seed.to.cityCode)){setError('Choose a different departure city.');return;}
  if(date<today||(returning&&(!end||end<=date))){setError('Choose future travel dates, with the return after departure.');return;}
  setError('');onSubmit({...seed,from:hotel?undefined:from?cityRef(from):undefined,date,returnDate:returning?end:undefined,adults:Number(adults),children});
 }}>
 <span className="commerce-eyebrow">YOUR TRIP · {seed.to.label}</span><h3>A few details, then your options.</h3>
 <p>{request.originMissing||request.datesMissing||request.travellersMissing?'I’ve kept what you shared. Confirm the remaining essentials below.':'Check these details before updating your search.'}</p>
 <div className="commerce-fields">
 {!hotel&&<label>Flying from<select name="origin" required value={origin} onChange={e=>setOrigin(e.target.value)}><option value="">Choose departure</option>{CITIES.filter(c=>c.code!==seed.to.cityCode).map(c=><option key={c.code} value={c.code}>{c.city} · {c.code}</option>)}</select></label>}
 <label>{hotel?"Check-in":"Departure"}<input name="departure" required type="date" min={toISO(new Date())} value={date} onChange={e=>{setDate(e.target.value);if(end&&end<=e.target.value)setEnd('');}}/></label>
 {returning&&<label>{hotel?"Check-out":"Return"}<input name="return" required type="date" min={date?addDays(date,1):toISO(new Date())} value={end} onChange={e=>setEnd(e.target.value)}/></label>}
 <label>Adults<select name="adults" required value={adults} onChange={e=>setAdults(e.target.value)}><option value="">How many?</option>{Array.from({length:9},(_,i)=><option key={i} value={i+1}>{i+1}</option>)}</select></label>
 <label>Children<select name="children" value={children} onChange={e=>setChildren(Number(e.target.value))}>{Array.from({length:9},(_,i)=><option key={i} value={i}>{i}</option>)}</select></label>
 </div>
 {!request.travellersMissing&&<small>Remembered: {travellersText(seed)} · {seed.cabin}</small>}
 {error&&<p role="alert">{error}</p>}<div className="commerce-actions"><button type="button" className="btn-outline sm" onClick={onCancel}>Cancel</button><button className="btn-dark sm" type="submit">Find sample options</button></div>
 </form>;
}
