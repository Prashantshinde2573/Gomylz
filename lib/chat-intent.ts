import { collectFlightIntake, completedFlight, conversationFlightQuestion, datesIn, flightPlace, isFlightAmendment, type FlightDraft } from "./flight-intake";
import { collectStayIntake, completedStay, hasStayDetails, stayQuestion, type StayIntake } from "./stay-intake";
import { travelBudget } from "./travel-budget";
import { applyFollowUp, preferredAirline, type Flight, type TripQuery } from "./demo";
import { nightsBetween } from "./dates";
import { discoveryStyles } from "./destination-discovery";
import { requestedHotelAmenities } from "./stays";

const flightWords = /\b(?:flights?|fly|flying|airfare|plane tickets?)\b/i;
const stayWords = /\b(?:hotels?|stays?|rooms?|hostels?|apartments?|accommodation|resorts?|lodging)\b/i;
const tripWords = /\b(?:trip|holiday|vacation|getaway|itinerary)\b/i;
const flightEdit = /\b(?:return date|departure|outbound|homebound|inbound|one[ -]way|round[ -]trip|cabin)\b/i;
const stayEdit = /\b(?:check[ -]?(?:in|out)|nights?|guests?|rooms?)\b/i;
const compareWords = /\b(?:compare|comparison|side by side|difference between)\b/i;
const discoveryWords = /\b(?:suggest|recommend|ideas?|inspiration|explore|destinations?|somewhere|anywhere|where should|where can|where to go)\b/i;
const bookingWords = /\b(?:book(?:ing)?|reserv(?:e|ation)|checkout|tickets?|confirm(?:ation)?|payment)\b/i;
const existingBooking = /\b(?:already booked|(?:my|existing|current|previous) (?:(?:flight|hotel) )?(?:booking|reservation|tickets?)|booking (?:status|reference|confirmation|number)|pnr|manage (?:a |my )?booking|cancel (?:my|the) flight|reschedule|refund status)\b/i;
const helpWords = /\b(?:how|can i|help|what|where)\b/i;
const airportStay = /\b(?:near|close to|by|around|at)\s+(?:(?:the|an?)\s+)?(?:[\w-]+\s+){0,3}airport\b|\bairport\s+(?:hotels?|stays?)\b/i;
const preferenceWords = /\b(?:cheaper|cheapest|affordable|better|upgrad(?:e|ed)|lowest|direct|non[ -]?stop|fastest|shortest|morning|afternoon|evening|refundable|cancellation|bags?|baggage|breakfast|luxury|boutique|budget|show all|clear|reset|sort|airline)\b|\b[345]\s*[- ]?stars?\b/i;

type Mode = "flights" | "stays";
type Context = {
  today: string;
  mode: Mode;
  flightDraft?: FlightDraft | null;
  stayDraft?: StayIntake | null;
  hasFlights?: boolean;
  hasStays?: boolean;
  discovery?: boolean;
};

export type ChatIntent =
  | { kind: "flight"; action: "start" | "continue" | "amend" | "refine" }
  | { kind: "stay"; action: "start" | "continue" | "amend" | "refine" }
  | { kind: "trip" | "discovery" | "budget-discovery" | "booking-help" | "existing-booking" | "clarify" | "greeting" | "thanks" }
  | { kind: "compare"; mode: Mode | "both" };

export function classifyChatIntent(text: string, context: Context): ChatIntent {
  const flight = flightWords.test(text);
  const amenityAsk = requestedHotelAmenities(text).length > 0;
  const stay = stayWords.test(text) || wantsAirportStay(text) || amenityAsk && (context.hasStays || Boolean(context.stayDraft));
  const trip = tripWords.test(text) && !/\b(?:return|round|one[ -]way) trip\b/i.test(text);
  const places = collectFlightIntake(text, context.today);
  const budget = travelBudget(text, 1, Boolean(context.discovery)) !== undefined;
  const preference = /\b(?:after|before)\s*\d{1,2}(?::\d\d)?\s*(?:am|pm)\b/i.test(text) || amenityAsk || preferenceWords.test(text) || budget || Boolean(preferredAirline(text)) || /\b(?:less expensive|lower price|any (?:fare|time)|stops? (?:are )?(?:fine|okay)|connections? (?:are )?(?:fine|okay)|include connections)\b/i.test(text);
  const discover = discoveryWords.test(text) && !places.to;
  const flightChange = flightEdit.test(text);
  const stayChange = stayEdit.test(text);
  const refresh = /\b(?:refresh|rerun|search again)\b/i.test(text);

  if (existingBooking.test(text) || /\b(?:cancel|refund|change)\s+(?:an? |the )?(?:booking|reservation|ticket)\b/i.test(text)) return { kind: "existing-booking" };
  if (compareWords.test(text)) return { kind: "compare", mode: flight && stay ? "both" : stay ? "stays" : flight ? "flights" : context.mode };
  if (bookingWords.test(text) && ((helpWords.test(text) && !places.to && !flight && !stay) || /\b(?:book (?:it|this|that)|check ?out|review (?:my |the )?(?:trip|booking)|how (?:do|can) i (?:book|pay)|(?:make|take) (?:a |the )?payment)\b/i.test(text) && !places.to && !datesIn(text, context.today).length)) {
    if (!/\bcheck[ -]?out\b/i.test(text) || !context.stayDraft && !context.hasStays && !stay) return { kind: "booking-help" };
  }
  if (/^(?:hi|hello|hey|good (?:morning|afternoon|evening))\s*[!.?]*$/i.test(text.trim())) return { kind: "greeting" };
  if (/^(?:thanks|thank you|cheers|great thanks)\s*[!.?]*$/i.test(text.trim())) return { kind: "thanks" };
  if (flight && stay) return { kind: "trip" };
  if ((discover || trip && !places.to && discoveryStyles(text).length > 0) && (!stay || trip)) return { kind: budget ? "budget-discovery" : "discovery" };
  if (context.discovery && !flight && !stay && (budget || places.from || datesIn(text, context.today).length > 0 || discoveryStyles(text).length > 0 || /\b(?:cheaper|cheapest|more ideas|weekends?|weekdays?|flexible|fixed dates|any budget|any style)\b/i.test(text))) {
    return { kind: budget || /\bcheap/i.test(text) ? "budget-discovery" : "discovery" };
  }
  if (trip && (places.to || places.from) && !flight && !stay && !/\b(?:edit|change|update|move)\b/i.test(text)) return { kind: "trip" };
  if (stay || stayChange && !flight && !flightChange && (context.stayDraft || context.hasStays)) {
    if (context.stayDraft) return { kind: "stay", action: "continue" };
    const changesDates = hasStayDetails(text) || /\b(?:change|edit|move|update)\b/i.test(text);
    if (context.hasStays && (refresh || places.to || changesDates)) return { kind: "stay", action: "amend" };
    if (context.hasStays && preference) return { kind: "stay", action: "refine" };
    return { kind: "stay", action: "start" };
  }
  if (flight || flightChange) {
    if (context.flightDraft) return { kind: "flight", action: "continue" };
    if (context.hasFlights && (refresh || isFlightAmendment(text) || places.from || places.to)) return { kind: "flight", action: "amend" };
    if (context.hasFlights && preference) return { kind: "flight", action: "refine" };
    if (context.hasFlights && /^find flights[.!]?$/i.test(text.trim())) return { kind: "flight", action: "refine" };
    return { kind: "flight", action: "start" };
  }
  if (context.flightDraft) return { kind: "flight", action: "continue" };
  if (context.stayDraft) return { kind: "stay", action: "continue" };
  if (context.mode === "stays" && context.hasStays) {
    if (hasStayDetails(text) || places.to || refresh) return { kind: "stay", action: "amend" };
    if (preference) return { kind: "stay", action: "refine" };
  }
  if (context.hasFlights) {
    if (isFlightAmendment(text) || refresh) return { kind: "flight", action: "amend" };
    if (preference) return { kind: "flight", action: "refine" };
  }
  if (trip && (places.to || places.from)) return { kind: "trip" };
  if (places.to || places.from) return { kind: "flight", action: "start" };
  if (budget) return { kind: "budget-discovery" };
  if (trip || /\b(?:beach|weekend|city break|ski|honeymoon|family holiday)\b/i.test(text)) return { kind: "discovery" };
  if (bookingWords.test(text)) return { kind: "booking-help" };
  return { kind: "clarify" };
}

export function wantsAirportStay(text: string): boolean {
  if (airportStay.test(text)) return true;
  const location = text.match(/\b(?:near|close to|by|around)\s+(.+)$/i)?.[1];
  return Boolean(location && flightPlace(location)?.kind === "airport");
}

export function advanceFlightIntake(text: string, today: string, previous?: FlightDraft) {
  const draft = collectFlightIntake(text, today, previous, false);
  const question = conversationFlightQuestion(draft);
  return { draft: { ...draft, awaiting: question?.step }, question, query: question ? null : completedFlight(draft) };
}

export function splitTripRequest(text: string, today: string) {
  const hotel = text.match(/\b(?:and|plus|with)\s+(?:(?:a|an)\s+)?(?:hotel|stay|accommodation|resort|room)s?\b.*$/i);
  if (!hotel) return { flight: text, stay: "" };
  const flight = text.slice(0, hotel.index);
  const destination = !collectFlightIntake(flight, today).to ? flightPlace(hotel[0]) : undefined;
  return { flight: destination ? `${flight} to ${destination.label}` : flight, stay: hotel[0] };
}

export function stayIntakeFromQuery(query: TripQuery): StayIntake {
  return {
    to: query.to, date: query.date, end: query.returnDate,
    nights: query.returnDate ? nightsBetween(query.date, query.returnDate) : undefined,
    adults: query.adults, children: query.children,
    rooms: query.rooms ?? Math.max(1, Math.ceil((query.adults + query.children) / 2)),
  };
}

export function advanceStayIntake(text: string, today: string, previous?: StayIntake, flight?: TripQuery) {
  const draft = collectStayIntake(text, today, previous, flight);
  const question = stayQuestion(draft);
  return { draft, question, query: question ? null : completedStay(draft) };
}

type FlightPreference = "budget" | "stops" | "time" | "bags" | "refunds" | "airline" | "sort";
export type FlightPreferences = Partial<Record<FlightPreference, string>>;

export function updateFlightPreferences(current: FlightPreferences, text: string, rate: number): FlightPreferences {
  if (/\b(?:all flights|show all|reset|clear)\b/i.test(text)) return {};
  const next = { ...current };
  const budget = !/\b(?:per night|nightly|hotel budget)\b/i.test(text) ? travelBudget(text, rate) : undefined;
  if (budget !== undefined) next.budget = `under £${budget}`;
  if (/\b(?:any budget|no (?:budget|price) limit)\b/i.test(text)) delete next.budget;
  if (/\b(?:direct|non[ -]?stop)\b/i.test(text)) next.stops = "direct";
  if (/\b(?:stops? (?:are )?(?:fine|okay)|any number of stops|include connections)\b/i.test(text)) next.stops = "any stops";
  const time = text.match(/\b(?:morning|afternoon|evening|at night|night departures?)\b/i);
  const threshold = text.match(/\b(after|before)\s*(1[0-2]|[1-9])(?::([0-5]\d))?\s*(am|pm)\b/i);
  if (threshold) next.time = threshold[0].toLowerCase();
  else if (time) next.time = time[0];
  if (/\bany (?:departure )?time\b/i.test(text)) delete next.time;
  if (/\b(?:bags?|luggage|baggage)\b/i.test(text)) next.bags = "checked bag";
  if (/\b(?:no|without) (?:checked )?(?:bags?|luggage|baggage)\b/i.test(text)) delete next.bags;
  if (/\brefundable\b/i.test(text)) next.refunds = "refundable";
  if (/\b(?:any fare|non[ -]?refundable(?: is fine)?)\b/i.test(text)) delete next.refunds;
  const airline = preferredAirline(text);
  if (airline) next.airline = `Airline: ${airline}`;
  if (/\b(?:any airline|no airline preference)\b/i.test(text)) next.airline = "any airline";
  if (/\b(?:cheaper|cheapest|cheap|lower price|less expensive|more affordable|lowest price)\b/i.test(text)) next.sort = "cheapest";
  if (/\b(?:fast(?:er|est)?|quick(?:er|est)?|shortest)\b/i.test(text)) next.sort = "fastest";
  return next;
}

export function matchingSampleFlights(flights: Flight[], preferences: FlightPreferences): Flight[] {
  return Object.values(preferences).reduce(
    (current, preference) => applyFollowUp(preference, flights, current, 1, true).flights,
    flights,
  );
}
