import type { Flight, Stay, TripQuery } from "./demo";
import { bookStay, hotelRooms } from "./stays";

type Product = "flight" | "hotel";
type Action =
  | { kind: "select"; product: Product; index: number }
  | { kind: "review" | "return" | "consequential" };
const ORDINALS = ["first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth"];

export function bookingAction(text: string, active: Product): Action | undefined {
  const normalized = text.trim().replace(/[.!?]+$/, "").toLowerCase();
  if (/^(?:(?:yes[, ]+)?(?:confirm(?: (?:(?:my|the|this) )?booking)?|pay(?: now| for (?:it|this))?|charge (?:me|my card)|(?:book|reserve) (?:it|this|that)(?: now)?))$/.test(normalized)) return { kind: "consequential" };
  if (/^(?:review (?:my |the )?(?:trip|cart|booking|selections?)|go to (?:the )?cart|checkout)$/.test(normalized)) return { kind: "review" };
  if (/^(?:(?:go )?back to (?:my |the )?(?:options|results|search results)|show (?:my|the) previous (?:options|results))$/.test(normalized)) return { kind: "return" };
  const match = /^(?:please )?(?:select|choose|pick|add) (?:the )?(?:(flight|hotel|stay|option) )?(#?\d{1,2}|first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth)(?: (flight|hotel|stay|option))?(?: to (?:my |the )?(?:cart|trip))?$/.exec(normalized);
  if (!match) return;
  const product = match[1] === "option" || !match[1] ? match[3] : match[1];
  const index = /^\d/.test(match[2].replace("#", "")) ? Number(match[2].replace("#", "")) - 1 : ORDINALS.indexOf(match[2]);
  return { kind: "select", product: product === "flight" ? "flight" : product === "hotel" || product === "stay" ? "hotel" : active, index };
}

export function bookingReviewData(flight?: Flight, stay?: Stay, flightExpired = false) {
  const flightTotal = flight?.priceGBP ?? 0;
  const stayTotal = stay ? stay.pricePerNightGBP * stay.nights : 0;
  return {
    status: flight || stay ? flightExpired && flight ? "selection-expired" : "sample-selection" : "empty",
    flightTotal,
    stayTotal,
    subtotal: flightTotal + stayTotal,
    separateCityTax: stay?.booking?.cityTaxGBP,
  } as const;
}

export function comparisonPositions(text: string): number[] | undefined {
  const match = /(?:\b(?:flights?|hotels?|stays?|options?)\s+|^compare\s+)(#?\d{1,2}(?:(?:\s*,\s*|\s+(?:and|vs\.?|versus)\s+)#?\d{1,2})+)[.!?]*$/i.exec(text.trim());
  if (!match) return;
  return [...new Set(Array.from(match[1].matchAll(/\d+/g), token => Number(token[0]) - 1))];
}

function legIdentity(flight?: Flight): string {
  return flight
    ? [flight.flightNo, flight.fromCode, flight.toCode, flight.depDate, flight.depTime, flight.arrDate, flight.arrTime, flight.cabin].join("/")
    : "";
}

export function checkSelectedFlight(previous: Flight, options: Flight[]) {
  const next = options.find(flight =>
    legIdentity(flight) === legIdentity(previous) && legIdentity(flight.onward) === legIdentity(previous.onward),
  );
  if (!next) return { status: "missing" } as const;
  if (next.priceGBP !== previous.priceGBP) return { status: "price-changed", old: previous.priceGBP, current: next.priceGBP } as const;
  return { status: "unchanged", flight: next } as const;
}

export function checkSelectedRoom(previous: Stay, options: Stay[], query: TripQuery) {
  const property = options.find(stay => stay.id === previous.id && stay.name === previous.name && stay.area === previous.area && stay.nights === previous.nights);
  if (!property || !previous.booking) return { status: "missing" } as const;
  const rateId = previous.booking.rateId;
  for (const room of hotelRooms(property, query)) {
    const rate = room.rates.find(item => item.id === rateId);
    if (!rate) continue;
    const stay = bookStay(property, query, room, rate);
    const old = previous.pricePerNightGBP * previous.nights;
    const current = stay.pricePerNightGBP * stay.nights;
    if (old !== current) return { status: "price-changed", old, current } as const;
    if (stay.booking?.cityTaxGBP !== previous.booking.cityTaxGBP) return { status: "charges-changed" } as const;
    return { status: "unchanged", stay } as const;
  }
  return { status: "missing" } as const;
}
