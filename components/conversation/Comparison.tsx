import type { Flight, Stay, TripQuery } from "@/lib/demo";
import { hotelInfo } from "@/lib/stays";
import { fmtDuration, fmtShort } from "@/lib/dates";

type Props = {
  flights: Flight[];
  stays: Stay[];
  query: TripQuery | null;
  format: (value: number) => string;
  onFlight: (flight: Flight) => void;
  onStay: (stay: Stay) => void;
  onRemoveFlight: (id: string) => void;
  onRemoveStay: (id: string) => void;
  onClear: () => void;
};

function legTime(flight: Flight, arrival: boolean) {
  return arrival
    ? flight.toCode + " · " + flight.arrTime + " " + fmtShort(flight.arrDate)
    : flight.fromCode + " · " + flight.depTime + " " + fmtShort(flight.depDate);
}

function stops(flight: Flight) {
  return flight.stops === 0 ? "Nonstop" : flight.stops + (flight.stops === 1 ? " stop" : " stops");
}

export function Comparison({ flights, stays, query, format, onFlight, onStay, onRemoveFlight, onRemoveStay, onClear }: Props) {
  if (!flights.length && !stays.length) return null;
  const total = (stay: Stay) => stay.pricePerNightGBP * stay.nights;
  const lowestFare = Math.min(...flights.map(flight => flight.priceGBP));
  const lowestStay = Math.min(...stays.map(total));
  const shortest = Math.min(...flights.map(flight => flight.durationMin + (flight.onward?.durationMin ?? 0)));
  const flightRows: [string, (flight: Flight) => string][] = [
    ["Departure · local", flight => [legTime(flight, false), flight.onward && legTime(flight.onward, false)].filter(Boolean).join(" / ")],
    ["Arrival · local", flight => [legTime(flight, true), flight.onward && legTime(flight.onward, true)].filter(Boolean).join(" / ")],
    ["Flight duration", flight => [fmtDuration(flight.durationMin), flight.onward && fmtDuration(flight.onward.durationMin)].filter(Boolean).join(" / ")],
    ["Stops", flight => [stops(flight), flight.onward && stops(flight.onward)].filter(Boolean).join(" / ")],
    ["Sample baggage", flight => Number.isFinite(flight.carryOn) && Number.isFinite(flight.checked) ? flight.carryOn + " cabin, " + flight.checked + " checked" : "Unavailable"],
    ["Refunds", flight => flight.refundable ? "Refundable sample fare" : "Non-refundable sample fare"],
  ];
  return (
    <section className="commerce-panel" aria-label="Compare trip options">
      <div className="commerce-panel-head"><h3>Compare your options</h3><button type="button" className="link-btn" onClick={onClear}>Clear comparison</button></div>
      <p>Prices and conditions are illustrative. A live supplier quote is needed to book.</p>
      {flights.length > 0 && <div className="commerce-table" role="region" aria-label="Flight comparison" tabIndex={0}>
        <table>
          <caption>Flights · times shown locally</caption>
          <thead><tr><th scope="col">Flight</th>{flights.map(flight => <th scope="col" key={flight.id}>
            {flight.airline} · {flight.flightNo}
            {flight.onward && <small>Onward with {flight.onward.airline} · {flight.onward.flightNo}</small>}
            <button type="button" onClick={() => onRemoveFlight(flight.id)} aria-label={"Remove " + flight.flightNo + " from comparison"}>×</button>
          </th>)}</tr></thead>
          <tbody>
            <tr><th scope="row">Sample trip total</th>{flights.map(flight => <td key={flight.id}>
              <strong>{format(flight.priceGBP)}</strong>
              {flights.length > 1 && <small>{flight.priceGBP === lowestFare ? "Lowest listed fare" : format(flight.priceGBP - lowestFare) + " more than the lowest listed fare"}</small>}
            </td>)}</tr>
            {flightRows.map(([label, describe]) => <tr key={label}><th scope="row">{label}</th>{flights.map(flight => <td key={flight.id}>{describe(flight)}</td>)}</tr>)}
            <tr><th scope="row">Why choose it?</th>{flights.map(flight => <td key={flight.id}>
              {flight.durationMin + (flight.onward?.durationMin ?? 0) === shortest && flights.length > 1 ? "Shortest shown flying time. " : ""}
              {flight.stops === 0 && (!flight.onward || flight.onward.stops === 0) ? "Nonstop on each shown leg." : "Includes a stop on at least one shown leg."}
            </td>)}</tr>
            <tr><th scope="row">Select</th>{flights.map(flight => <td key={flight.id}><button type="button" className="btn-dark sm" onClick={() => onFlight(flight)}>Select flight</button></td>)}</tr>
          </tbody>
        </table>
      </div>}
      {stays.length > 0 && query && <div className="commerce-table" role="region" aria-label="Hotel comparison" tabIndex={0}>
        <table>
          <caption>Stays · room rates are illustrative</caption>
          <thead><tr><th scope="col">Property</th>{stays.map(stay => <th scope="col" key={stay.id}>{stay.name}<button type="button" onClick={() => onRemoveStay(stay.id)} aria-label={"Remove " + stay.name + " from comparison"}>×</button></th>)}</tr></thead>
          <tbody>
            <tr><th scope="row">Sample stay total</th>{stays.map(stay => <td key={stay.id}><strong>{format(total(stay))}</strong><small>{format(stay.pricePerNightGBP)} per night · {stay.nights} nights</small>
              {stays.length > 1 && <small>{total(stay) === lowestStay ? "Lowest listed stay total" : format(total(stay) - lowestStay) + " more than the lowest listed stay"}</small>}
            </td>)}</tr>
            <tr><th scope="row">Location</th>{stays.map(stay => <td key={stay.id}>{hotelInfo(stay, query).address}</td>)}</tr>
            <tr><th scope="row">Room category</th>{stays.map(stay => <td key={stay.id}>{stay.booking?.roomName ?? "Choose a room to see category"}</td>)}</tr>
            <tr><th scope="row">Guest rating</th>{stays.map(stay => <td key={stay.id}>Unavailable</td>)}</tr>
            <tr><th scope="row">Sample amenities</th>{stays.map(stay => <td key={stay.id}>{hotelInfo(stay, query).amenities.join(", ")}</td>)}</tr>
            <tr><th scope="row">Why choose it?</th>{stays.map(stay => {
              const info = hotelInfo(stay, query);
              return <td key={stay.id}>{info.breakfast ? "Breakfast listed. " : ""}{info.freeCancellation ? "Sample refundable rates shown. " : "Check cancellation terms for the room. "}{stays.length > 1 && total(stay) === lowestStay ? "Lowest sample total in this comparison." : "Compare room conditions before choosing."}</td>;
            })}</tr>
            <tr><th scope="row">Select</th>{stays.map(stay => <td key={stay.id}><button type="button" className="btn-dark sm" onClick={() => onStay(stay)}>See room options</button></td>)}</tr>
          </tbody>
        </table>
      </div>}
    </section>
  );
}
