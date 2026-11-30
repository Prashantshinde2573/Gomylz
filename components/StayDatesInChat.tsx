"use client";

import { useState, type FormEvent } from "react";
import { Calendar } from "./Calendar";
import { CalendarIcon } from "./Icons";
import { addDays, fmtShort, toISO } from "@/lib/dates";

export function StayDatesInChat({ onSubmit }: { onSubmit: (date: string, nights: number) => void }) {
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState<string | null>(null);
  const [nights, setNights] = useState("");
  const [error, setError] = useState("");
  const today = toISO(new Date());
  const count = Number(nights);
  function submit(event: FormEvent) {
    event.preventDefault();
    if (!date || date < today || !Number.isInteger(count) || count < 1 || count > 30) {
      setError("Choose a check-in date and enter between 1 and 30 nights.");
      return;
    }
    onSubmit(date, count);
  }
  return <div className="stay-chat-dates">
    {!open ? <><p>Enter dates</p><button type="button" className="btn-outline sm" onClick={() => setOpen(true)}><CalendarIcon size={16}/> Add Date</button></> : <form onSubmit={submit}>
      <p>Please enter dates and total nights to stay</p>
      <Calendar mode="single" minISO={today} value={{start:date,end:null}} onChange={value=>{setDate(value.start);setError("");}}/>
      <label>Total nights<input autoComplete="off" type="number" min="1" max="30" step="1" required value={nights} placeholder="Number of nights" onChange={e=>{setNights(e.target.value);setError("");}}/></label>
      {date && Number.isInteger(count) && count > 0 && count <= 30 && <small>Check-in {fmtShort(date)} · Check-out {fmtShort(addDays(date,count))}</small>}
      {error && <p role="alert">{error}</p>}
      <div><button type="submit" className="btn-dark sm">Show stays</button><button type="button" className="link-btn" onClick={()=>setOpen(false)}>Cancel</button></div>
    </form>}
  </div>;
}
