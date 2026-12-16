"use client";

import { useId, useRef, useState } from "react";
import { SlidersHorizontal } from "lucide-react";
import { CITIES } from "@/lib/airports";
import { DISCOVERY_STYLES } from "@/lib/destination-guides";
import { AMENITIES } from "@/lib/stays";
import { readTravelPreferences, type TravelPreferences as Preferences } from "@/lib/travel-preferences";
import css from "./TravelPreferences.module.css";

type Props = {
  preferences: Preferences;
  rate: number;
  currency: string;
  onSave: (preferences: Preferences | null) => boolean;
};

export function TravelPreferences({ preferences, rate, currency, onSave }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [formVersion, setFormVersion] = useState(0);
  const [error, setError] = useState("");
  const localAmount = (amount?: number) => amount === undefined ? "" : Math.round(amount * rate * 100) / 100;

  function open() {
    setError("");
    setFormVersion(version => version + 1);
    dialog.current?.showModal();
  }

  function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const amount = (key: string) => Number(data.get(key)) / rate;
    const next = readTravelPreferences({
      styles: data.getAll("styles"),
      destinations: data.getAll("destinations"),
      amenities: data.getAll("amenities"),
      airline: data.get("airline"),
      stops: data.get("stops"),
      hotelCategory: Number(data.get("hotelCategory")),
      flightBudgetGBP: amount("flightBudget"),
      nightlyBudgetGBP: amount("nightlyBudget"),
      tripBudgetGBP: amount("tripBudget"),
      timing: data.get("timing"),
      flexibility: data.get("flexibility"),
      travelMonth: Number(data.get("travelMonth")),
    });
    if (onSave(next)) dialog.current?.close();
    else setError("This browser could not save your preferences.");
  }

  function remove() {
    if (onSave(null)) dialog.current?.close();
    else setError("This browser could not remove your saved preferences.");
  }

  return <>
    <button type="button" className="chat-icon-button" aria-haspopup="dialog" aria-label="Travel preferences" title="Travel preferences" onClick={open}>
      <SlidersHorizontal size={19}/>
    </button>
    <dialog ref={dialog} aria-labelledby={titleId} className={css.dialog}>
      <header className={css.heading}>
        <div><h2 id={titleId}>Travel preferences</h2><p>Save the preferences you want Mylz to use in future chats on this device. Details you give for a trip take priority.</p></div>
        <button type="button" className="link-btn" onClick={() => dialog.current?.close()}>Close</button>
      </header>
      <form key={formVersion} className={css.form} onSubmit={save}>
        <div className={css.fields}>
          <label>Trip budget ({currency})<input name="tripBudget" type="number" min="0.01" step="0.01" defaultValue={localAmount(preferences.tripBudgetGBP)}/></label>
          <label>Flight budget ({currency}, total)<input name="flightBudget" type="number" min="0.01" step="0.01" defaultValue={localAmount(preferences.flightBudgetGBP)}/></label>
          <label>Stay budget ({currency}, per night)<input name="nightlyBudget" type="number" min="0.01" step="0.01" defaultValue={localAmount(preferences.nightlyBudgetGBP)}/></label>
          <label>Preferred airline<input name="airline" maxLength={60} defaultValue={preferences.airline} placeholder="Any airline"/></label>
          <label>Flight connections<select name="stops" defaultValue={preferences.stops ?? ""}><option value="">No preference</option><option value="nonstop">Prefer nonstop</option><option value="connections">Connections are fine</option></select></label>
          <label>Hotel category<select name="hotelCategory" defaultValue={preferences.hotelCategory ?? ""}><option value="">Any category</option>{[3, 4, 5].map(stars => <option key={stars} value={stars}>{stars} stars</option>)}</select></label>
          <label>Travel timing<select name="timing" defaultValue={preferences.timing ?? ""}><option value="">Any time</option><option value="weekend">Weekends</option><option value="weekdays">Weekdays</option></select></label>
          <label>Preferred month<select name="travelMonth" defaultValue={preferences.travelMonth ?? ""}><option value="">Any month</option>{Array.from({length: 12}, (_, month) => <option key={month} value={month + 1}>{new Intl.DateTimeFormat("en-GB", { month: "long", timeZone: "UTC" }).format(new Date(Date.UTC(2027, month, 1)))}</option>)}</select></label>
          <label>Date flexibility<select name="flexibility" defaultValue={preferences.flexibility ?? ""}><option value="">No preference</option><option value="flexible">Flexible dates</option><option value="fixed">Fixed dates</option></select></label>
        </div>
        <fieldset><legend>Travel style</legend><div className={css.choices}>{DISCOVERY_STYLES.map(style => <label key={style}><input type="checkbox" name="styles" value={style} defaultChecked={preferences.styles.includes(style)}/>{style}</label>)}</div></fieldset>
        <fieldset><legend>Hotel amenities</legend><div className={css.choices}>{AMENITIES.map(amenity => <label key={amenity}><input type="checkbox" name="amenities" value={amenity} defaultChecked={preferences.amenities.includes(amenity)}/>{amenity}</label>)}</div></fieldset>
        <details>
          <summary>Preferred destinations {preferences.destinations.length ? "(" + preferences.destinations.length + " saved)" : ""}</summary>
          <div className={css.choices}>{CITIES.map(city => <label key={city.code}><input type="checkbox" name="destinations" value={city.code} defaultChecked={preferences.destinations.includes(city.code)}/>{city.city}</label>)}</div>
        </details>
        {error && <p role="alert">{error}</p>}
        <footer className={css.actions}>
          <button type="button" className="link-btn" onClick={remove}>Remove saved preferences</button>
          <button type="submit" className="btn-dark sm">Save on this device</button>
        </footer>
      </form>
    </dialog>
  </>;
}
