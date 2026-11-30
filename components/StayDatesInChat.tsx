"use client";
import { useState, type FormEvent } from "react";
import { Calendar, type DateRange } from "./Calendar";
import { addDays, fmtShort, nightsBetween, toISO } from "@/lib/dates";
export function StayDatesInChat({initialDate,initialNights,onSubmit}:{initialDate?:string;initialNights?:number;onSubmit:(date:string,nights:number)=>void}) {
 const [range,setRange]=useState<DateRange>({start:initialDate??null,end:null});
 const [nights,setNights]=useState(initialNights?String(initialNights):'');const [error,setError]=useState('');
 const count=Number(nights);const end=range.end??(range.start&&count>=1&&count<=30?addDays(range.start,count):null);
 function submit(e:FormEvent){e.preventDefault();if(!range.start||range.start<toISO(new Date())||!end||nightsBetween(range.start,end)<1||nightsBetween(range.start,end)>30){setError('Choose valid dates for a stay of 1–30 nights.');return;}onSubmit(range.start,nightsBetween(range.start,end));}
 return <form className="stay-message-input" onSubmit={submit}>
  <Calendar mode="range" minISO={toISO(new Date())} value={range} onChange={value=>{setRange(value);setError('');if(value.start&&value.end)setNights(String(nightsBetween(value.start,value.end)));}}/>
  <label>Total nights<input type="number" min="1" max="30" step="1" value={nights} placeholder="Or enter nights" onChange={e=>{setNights(e.target.value);setRange(r=>({...r,end:null}));setError('');}}/></label>
  {range.start&&<small>Check-in {fmtShort(range.start)}{end?` · Check-out ${fmtShort(end)}`:''}</small>}
  {error&&<small role="alert">{error}</small>}
  <button type="submit" className="btn-dark sm">Confirm dates</button>
 </form>;
}
export function StayCountInChat({kind,onSubmit}:{kind:'guests'|'rooms';onSubmit:(count:number)=>void}) {
 const [value,setValue]=useState('');
 return <form className="stay-message-count" onSubmit={e=>{e.preventDefault();const n=Number(value);if(Number.isInteger(n)&&n>=1&&n<=9)onSubmit(n);}}><div>{[1,2,3,4].map(n=><button key={n} type="button" className="chip" onClick={()=>onSubmit(n)}>{n} {kind==='rooms'?(n===1?'room':'rooms'):(n===1?'guest':'guests')}</button>)}</div><label>{kind==='rooms'?'Number of rooms':'Number of guests'}<input type="number" min="1" max="9" step="1" required value={value} placeholder="Enter another number" onChange={e=>setValue(e.target.value)}/></label><button type="submit" className="btn-dark sm">Continue</button></form>;
}
