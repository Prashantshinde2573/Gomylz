"use client";

import { Check, ChevronDown } from "lucide-react";
import type { BookingContact, TravellerDetails, TravellerSlot } from "@/lib/demo-travellers";
import ui from "./InChatCheckout.module.css";

type Props = {
  slots: TravellerSlot[];
  travellers: TravellerDetails[];
  contact: BookingContact;
  active: number | null;
  passportThrough?: string;
  error: string;
  validate: (index: number) => string;
  onActive: (index: number | null) => void;
  onChange: (index: number, field: keyof TravellerDetails, value: string) => void;
  onContact: (field: keyof BookingContact, value: string) => void;
  onFill: () => void;
  onReuse?: () => void;
};

export function CheckoutTravellers({ slots, travellers, contact, active, passportThrough, error, validate, onActive, onChange, onContact, onFill, onReuse }: Props) {
  return <>
    <div className={ui.sectionHead}><h3>Traveller details</h3>
      <button type="button" className={ui.demoFill} onClick={onFill}>Demo Fill</button>
    </div>
    <p className={ui.muted}>Use fictional details for this demo. Only traveller names are saved with the booking.</p>
    {onReuse && <button type="button" className={`link-btn ${ui.reuse}`} onClick={onReuse}>Use previous traveller details</button>}
    {slots.map((slot, index) => {
      const person = travellers[index];
      const open = active === index;
      const saved = !validate(index);
      const description = [slot.child ? "Child" : "Adult", slot.room && `Room ${slot.room}`].filter(Boolean).join(" · ");
      return <section key={index} className={ui.travellerCard}>
        <button type="button" className={ui.travellerToggle} aria-expanded={open} aria-controls={`booking-traveller-${index}`} onClick={() => onActive(open ? null : index)}>
          <span><strong>{slot.label}</strong><small>{saved ? `${person.given} ${person.family} · ` : ""}{description}</small></span>
          <span>{saved && <Check size={17} aria-label="Details complete" />}<ChevronDown size={16} aria-hidden="true" /></span>
        </button>
        <div id={`booking-traveller-${index}`} hidden={!open} className={ui.travellerFields}>
          {error && <p className={ui.error} role="alert">{error}</p>}
          <fieldset className={ui.person}>
            <legend>Personal details</legend>
            <div className={ui.fields}>
              <label>First name<input autoComplete="off" maxLength={70} value={person.given} onChange={e => onChange(index, "given", e.target.value)} /></label>
              <label>Last name<input autoComplete="off" maxLength={70} value={person.family} onChange={e => onChange(index, "family", e.target.value)} /></label>
              <label>Gender as shown on ID<select value={person.gender} onChange={e => onChange(index, "gender", e.target.value)}><option value="">Select</option><option>Male</option><option>Female</option></select></label>
              <label>Date of birth<input type="date" value={person.birth} onChange={e => onChange(index, "birth", e.target.value)} /></label>
            </div>
          </fieldset>
          {passportThrough && slot.flying && <fieldset className={ui.person}>
            <legend>Passport</legend>
            <div className={ui.fields}>
              <label>Passport number<input autoComplete="off" maxLength={14} value={person.passport} onChange={e => onChange(index, "passport", e.target.value)} /></label>
              <label>Passport expiry date<input type="date" min={passportThrough} value={person.passportExpiry} onChange={e => onChange(index, "passportExpiry", e.target.value)} /></label>
              <label>Nationality<input autoComplete="off" maxLength={60} value={person.nationality} onChange={e => onChange(index, "nationality", e.target.value)} /></label>
            </div>
          </fieldset>}
          {index === 0 && <fieldset className={ui.person}>
            <legend>Contact</legend>
            <div className={ui.fields}>
              <label>Email<input type="email" autoComplete="off" maxLength={120} value={contact.email} onChange={e => onContact("email", e.target.value)} /></label>
              <label>Phone number<input type="tel" autoComplete="off" placeholder="+ country code" maxLength={24} value={contact.phone} onChange={e => onContact("phone", e.target.value)} /></label>
            </div>
          </fieldset>}
        </div>
      </section>;
    })}
  </>;
}
