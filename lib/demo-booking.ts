import type {Flight,Stay,TripQuery} from './demo';
export function demoHotelQuote(stay:Stay,query:TripQuery){
 const nights=stay.nights;
 const subtotal=stay.pricePerNightGBP*nights;
 const cityTax=stay.booking?.cityTaxGBP??3*query.adults*nights;
 return {nights,nightly:stay.pricePerNightGBP,subtotal,fees:0,checkoutTotal:subtotal,cityTax,tripTotal:subtotal+cityTax};
}
export function validDemoGuest(guest:{given:string;family:string;email:string;phone:string}){
 return Boolean(guest.given.trim()&&guest.family.trim()&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(guest.email)&&(!guest.phone.trim()||/^\+?[\d ()-]{7,25}$/.test(guest.phone)));
}

export type DemoPaymentMethod = "card" | "wallet";
export const demoPaymentLabels: Record<DemoPaymentMethod, string> = {
  card: "Credit card",
  wallet: "Wallet",
};

type DemoReceipt = {
  reference: string;
  confirmedAt: number;
  leadGuest: string;
  passengers?: string[];
  payment: { currency: string; method: DemoPaymentMethod; roomTotal: string; flightTotal?: string; baggage?: string; fees: string; total: string; cityTax: string };
};

type DemoHotelDetails = {
  hotel: { name: string; address: string; photo: string };
  stay: {
    checkIn: string;
    checkOut: string;
    guests: string;
    rooms: number;
    room: string;
    rate: string;
    cancellation: string;
  };
};

export type DemoHotelTrip = DemoReceipt & DemoHotelDetails & { flight?: never };

export type DemoFlightDetails = {
  airline: string;
  route: string;
  destination: string;
  guests: string;
  cabin: string;
  bagAllowance: string;
  extraBags?: number;
  legs: { route: string; date: string; arrivalDate: string; departure: string; arrival: string; number: string; airline?: string }[];
};

export type DemoFlightTrip = DemoReceipt & { flight: DemoFlightDetails } & Partial<DemoHotelDetails>;
export type DemoTrip = DemoHotelTrip | DemoFlightTrip;
type DemoTripInput = Omit<DemoHotelTrip, "reference" | "confirmedAt"> | Omit<DemoFlightTrip, "reference" | "confirmedAt">;

export function demoTripCheckoutKey(id: string, flight: Flight | undefined, flightQuery: TripQuery | null, stay: Stay | undefined, hotelQuery: TripQuery | null) {
  if (!flight && stay && hotelQuery) return demoCheckoutKey(id, stay, hotelQuery);
  return "mylz-demo-trip-checkout:" + JSON.stringify([
    id, flight?.id, flight?.flightNo, flight?.depDate, flight?.depTime, flight?.onward?.flightNo,
    flight?.onward?.depDate, flight?.onward?.depTime, flight?.priceGBP, flight?.cabin, flightQuery?.returnDate, flightQuery?.adults, flightQuery?.children,
    stay && hotelQuery ? demoCheckoutKey(id, stay, hotelQuery) : null,
  ]);
}

export function testPaymentOutcome(method: DemoPaymentMethod, declineCard: boolean) {
  return method === "card" && declineCard ? "declined" : "approved";
}

const bookingPrefix = "mylz-demo-hotel-booking:";
const referencePattern = /^DEMO-[A-F0-9]{16}$/;

/** A repeated confirmation of the same selection in this tab uses the same reference. */
export function demoCheckoutKey(id: string, stay: Stay, query: TripQuery) {
  return "mylz-demo-hotel-checkout:" + JSON.stringify([
    id, stay.id, stay.booking?.rateId, stay.pricePerNightGBP,
    query.to.code, query.date, query.returnDate, query.adults, query.children, query.rooms ?? 1,
  ]);
}

export function getDemoTrip(storage: Storage, reference: string): DemoTrip | null {
  if (!referencePattern.test(reference)) return null;
  const raw = storage.getItem(bookingPrefix + reference);
  if (!raw) return null;
  try {
    const trip: DemoTrip = JSON.parse(raw);
    const { payment, hotel, stay, flight } = trip;
    const hasText = (values: unknown[]) => values.every(value => typeof value === "string" && value.length > 0);
    if (trip.reference !== reference || !Number.isFinite(trip.confirmedAt) ||
        !hasText([trip.leadGuest, payment.currency, payment.roomTotal, payment.fees, payment.total, payment.cityTax]) ||
        (trip.passengers !== undefined && (!Array.isArray(trip.passengers) || !trip.passengers.length || !hasText(trip.passengers))) ||
        (payment.method !== "card" && payment.method !== "wallet") ||
        ((hotel || stay) && (!hotel || !stay || !hasText([hotel.name, hotel.address, hotel.photo, stay.checkIn, stay.checkOut,
          stay.guests, stay.room, stay.rate, stay.cancellation]) || !Number.isInteger(stay.rooms) || stay.rooms < 1)) ||
        (flight && (!hasText([flight.airline, flight.route, flight.destination, flight.guests, flight.cabin, flight.bagAllowance, payment.flightTotal]) ||
          !flight.legs.length || !flight.legs.every(leg => hasText([leg.route, leg.date, leg.arrivalDate, leg.departure, leg.arrival, leg.number])))) ||
        (!hotel && !flight)) return null;
    return trip;
  } catch {
    return null;
  }
}

export function getDemoHotelTrip(storage: Storage, reference: string): DemoHotelTrip | null {
  const trip = getDemoTrip(storage, reference);
  return trip && !trip.flight ? trip : null;
}

export function saveDemoTrip(
  bookings: Storage,
  checkout: Storage,
  checkoutKey: string,
  details: DemoTripInput,
): DemoTrip {
  const existingReference = checkout.getItem(checkoutKey);
  const existing = existingReference && getDemoTrip(bookings, existingReference);
  if (existing) return existing;
  const reference = existingReference && referencePattern.test(existingReference)
    ? existingReference
    : "DEMO-" + crypto.randomUUID().replaceAll("-", "").slice(0, 16).toUpperCase();
  const trip = { ...details, reference, confirmedAt: Date.now() };
  checkout.setItem(checkoutKey, reference);
  bookings.setItem(bookingPrefix + reference, JSON.stringify(trip));
  return trip;
}

export function saveDemoHotelTrip(bookings: Storage, checkout: Storage, checkoutKey: string, details: Omit<DemoHotelTrip, "reference" | "confirmedAt">) {
  return saveDemoTrip(bookings, checkout, checkoutKey, details);
}

export function listDemoTrips(storage: Storage) {
  const trips: DemoTrip[] = [];
  for (let index = 0; index < storage.length; index++) {
    const key = storage.key(index);
    if (!key?.startsWith(bookingPrefix)) continue;
    const trip = getDemoTrip(storage, key.slice(bookingPrefix.length));
    if (trip) trips.push(trip);
  }
  return trips.sort((first, second) => second.confirmedAt - first.confirmedAt);
}

export function listDemoHotelTrips(storage: Storage) {
  return listDemoTrips(storage).filter((trip): trip is DemoHotelTrip => !trip.flight);
}
