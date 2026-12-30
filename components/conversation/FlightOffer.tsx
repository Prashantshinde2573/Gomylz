import { useId, useRef } from "react";
import { ChevronDown, Plane, Check, Minus } from "lucide-react";
import { cabinFare, demoFlightSegments, travellersText, type Flight, type TripQuery } from "@/lib/demo";
import { addDays, fmtShort, fmtDuration, fmtLong } from "@/lib/dates";
import ui from "./FlightOffer.module.css";

type Props = {
  searchId?: string; flight: Flight; query: TripQuery; index: number; format: (value: number) => string;
  open: boolean; selected: boolean; compared: boolean; expired: boolean; lowest: boolean;
  onToggle: () => void; onCompare: () => void; selectedCabin?: Flight["cabin"]; onSelect: (fare: Flight) => void;
};

export function departurePeriod(minutes: number) {
  if (minutes < 360) return "Early morning";
  if (minutes < 720) return "Morning";
  if (minutes < 1020) return "Afternoon";
  return "Evening";
}

function arrivalLabel(leg: Flight) {
  if (leg.arrDate === leg.depDate) return "";
  const day = leg.arrDate === addDays(leg.depDate, 1) ? "next day" :
    leg.arrDate === addDays(leg.depDate, -1) ? "previous day" : "";
  const year = leg.arrDate.slice(0,4) !== leg.depDate.slice(0,4) ? " " + leg.arrDate.slice(0,4) : "";
  return `Arrives ${day ? day + " · " : ""}${fmtShort(leg.arrDate)}${year}`;
}

export function FlightOffer({ searchId, flight: f, query, index, format, open, selected, selectedCabin, compared, expired, lowest, onToggle, onCompare, onSelect }: Props) {
  const panelId = useId();
  const shown = selectedCabin ? cabinFare(f, selectedCabin) : f;
  const cabins: Flight["cabin"][] = ["Economy", "Premium Economy", "Business"];
  if (f.cabin === "First") cabins.push("First");
  const card = useRef<HTMLElement>(null);
  const fareList = useRef<HTMLDivElement>(null);
  const fares = cabins.map(cabin => cabinFare(f, cabin));
  const benefits = [
    {label:"Refundable", read:(fare:Flight) => fare.refundable},
    {label:"Changes", read:(fare:Flight) => fare.changeFeeGBP === null ? false : fare.changeFeeGBP === 0 ? true : format(fare.changeFeeGBP)},
    {label:"Checked bags", read:(fare:Flight) => fare.checked ? String(fare.checked) : false},
    {label:"Carry-on", read:(fare:Flight) => fare.carryOn ? String(fare.carryOn) : false},
  ];
  function showCabin(index: number) {
    const list = fareList.current;
    const cell = list?.querySelectorAll("thead th")[index+1];
    if (!list || !cell) return;
    list.scrollTo({left:list.scrollLeft + cell.getBoundingClientRect().left - list.getBoundingClientRect().left - (list.querySelector("th")?.clientWidth ?? 0),
      behavior:matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth"});
  }

  function toggle() {

    onToggle();
    requestAnimationFrame(() => {
      if (!open && selectedCabin) showCabin(cabins.indexOf(selectedCabin));
      const target = card.current;
      const pane = target?.closest<HTMLElement>(".chat-transcript, .results-pane");
      if (!target || !pane) return;
      const rect = target.getBoundingClientRect();
      const bounds = pane.getBoundingClientRect();
      if (rect.top >= bounds.top && rect.bottom <= bounds.bottom) return;
      pane.scrollTo({ top: pane.scrollTop + rect.top - bounds.top - 12,
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
    });
  }
  return <article className={ui.offer} ref={card} data-selected={selected} data-mylz-search={searchId} data-mylz-product="flight" data-mylz-option={f.id}
    data-mylz-cabin={shown.cabin} data-mylz-nonstop={!f.stops && !f.onward?.stops}>
    <button className={ui.row} type="button" aria-expanded={open} aria-controls={panelId}
      aria-label={`${open ? "Hide details" : "Flight details"} · ${f.airline} ${f.flightNo} · ${f.depTime} to ${f.arrTime} ${arrivalLabel(f)} · ${format(shown.priceGBP)}`} onClick={toggle}>
      <span className={ui.mark}>{f.flightNo.slice(0,2)}</span>
      <span><strong>{f.depTime} – {f.arrTime}</strong><small>{index+1}. {f.airline} · {f.flightNo}</small></span>
      <span><strong>{fmtDuration(f.durationMin)}</strong><small>{f.fromCode} → {f.toCode}</small></span>
      <span><strong>{f.stops ? `${f.stops} stop${f.stops > 1 ? "s" : ""}` : "Nonstop"}</strong><small>{shown.cabin}</small></span>
      <span className={ui.price}><strong>{format(shown.priceGBP)}</strong><small>{selected ? "Selected" : lowest ? "Lowest total" : query.returnDate ? "Round trip" : "Trip total"}</small></span>
      <ChevronDown size={19} aria-hidden="true"/>
      {f.arrDate !== f.depDate && <span className={ui.arrival}>{arrivalLabel(f)}</span>}
    </button>
    {f.onward && <small className={ui.nextLeg}>{f.onward.fromCode} → {f.onward.toCode} · {fmtShort(f.onward.depDate)} · {f.onward.depTime} – {f.onward.arrTime}{f.onward.arrDate !== f.onward.depDate && <span className={ui.arrival}>{arrivalLabel(f.onward)}</span>}</small>}
    <div id={panelId} hidden={!open} className={ui.panel}>
      {open && <>
        <div className={ui.actions}><h4>Choose your fare</h4>
          <button type="button" aria-pressed={compared} onClick={onCompare}>{compared ? "Remove comparison" : "Compare flights"}</button>
        </div>
        <p className={ui.note}>{travellersText(query)} · {query.returnDate ? "Round trip" : query.onward ? "Multi-city" : "One way"} · Total including taxes</p>
        <div className={ui.jump} aria-label="Jump to cabin" role="group">
          {cabins.map((cabin,i)=><button type="button" key={cabin} onClick={()=>showCabin(i)}>{cabin === "Premium Economy" ? "Premium" : cabin}</button>)}
        </div>
        <div ref={fareList} className={ui.matrix} role="region" aria-label="Compare cabin fares" tabIndex={0}>
          <table>
            <thead><tr>
              <th scope="col"><a href={`#${panelId}-legs`}>Flight info</a></th>
              {fares.map(fare => {
                const active = selectedCabin === fare.cabin;
                return <th key={fare.cabin} scope="col" data-current={fare.cabin === shown.cabin}>
                  <span>{fare.cabin}</span>
                  <strong>{format(fare.priceGBP)}</strong>
                  <small>{active ? "Selected" : fare.priceGBP === shown.priceGBP ? "Trip total" :
                    `${format(Math.abs(fare.priceGBP-shown.priceGBP))} ${fare.priceGBP > shown.priceGBP ? "more" : "less"}`}</small>
                  <button type="button" disabled={expired} onClick={() => onSelect(fare)}
                    aria-label={`${active ? "Remove" : "Select"} ${fare.cabin} · ${format(fare.priceGBP)}`}>
                    {expired ? "Expired" : active ? "Remove" : "Select"}
                  </button>
                </th>;
              })}
            </tr></thead>
            <tbody>{benefits.map(({label,read}) => <tr key={label}>
              <th scope="row">{label}</th>
              {fares.map(fare => {
                const value = read(fare);
                return <td key={fare.cabin} data-current={fare.cabin === shown.cabin}>
                  {typeof value === "string" ? value : value ?
                    <Check size={19} aria-label="Included" role="img"/> :
                    <Minus size={16} aria-label="Not included" role="img"/>}
                </td>;
              })}
            </tr>)}</tbody>
          </table>
        </div>
        <p className={ui.note}>Bags per traveller · Changes may incur a fare difference.</p>
        <h4 id={`${panelId}-legs`} tabIndex={-1}>Flight details · {shown.cabin}</h4>
        {demoFlightSegments(shown,query).map((leg,i) => <section key={i} className={ui.leg}>
          <strong>{i ? query.onward ? "Onward" : "Return" : "Departure"} · {leg.airline} · {leg.flightNo}</strong>
          <p>{fmtLong(leg.depDate)} · {leg.depTime} · {leg.fromCity} ({leg.fromCode})</p>
          <span><Plane size={14} /> {fmtDuration(leg.durationMin)} · {leg.stops ? "Connection details unavailable" : "Nonstop"}</span>
          <p>{fmtLong(leg.arrDate)} · {leg.arrTime} · {leg.toCity} ({leg.toCode})</p>
          <small>{leg.cabin} · {leg.carryOn} cabin and {leg.checked} checked per person · {leg.refundable ? "Refundable" : "Non-refundable"} · {leg.changeFeeGBP === null ? "No changes" : leg.changeFeeGBP ? format(leg.changeFeeGBP) + " change fee plus fare difference" : "No change fee"}</small>
        </section>)}

      </>}
    </div>
  </article>;
}
