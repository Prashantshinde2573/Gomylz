import type {Stay,TripQuery} from './demo';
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
  card: "Test card",
  wallet: "Test wallet",
};

export type DemoHotelTrip = {
  reference: string;
  confirmedAt: number;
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
  leadGuest: string;
  payment: {
    currency: string;
    method: DemoPaymentMethod;
    roomTotal: string;
    fees: string;
    total: string;
    cityTax: string;
  };
};

const bookingPrefix = "mylz-demo-hotel-booking:";
const referencePattern = /^DEMO-[A-F0-9]{16}$/;

/** A repeated confirmation of the same selection in this tab uses the same reference. */
export function demoCheckoutKey(id: string, stay: Stay, query: TripQuery) {
  return "mylz-demo-hotel-checkout:" + JSON.stringify([
    id, stay.id, stay.booking?.rateId, stay.pricePerNightGBP,
    query.to.code, query.date, query.returnDate, query.adults, query.children, query.rooms ?? 1,
  ]);
}

export function getDemoHotelTrip(storage: Storage, reference: string): DemoHotelTrip | null {
  if (!referencePattern.test(reference)) return null;
  const raw = storage.getItem(bookingPrefix + reference);
  if (!raw) return null;
  try {
    const trip: DemoHotelTrip = JSON.parse(raw);
    const strings = [
      trip.hotel.name, trip.hotel.address, trip.hotel.photo, trip.stay.checkIn, trip.stay.checkOut,
      trip.stay.guests, trip.stay.room, trip.stay.rate, trip.stay.cancellation, trip.leadGuest,
      trip.payment.currency, trip.payment.roomTotal, trip.payment.fees, trip.payment.total, trip.payment.cityTax,
    ];
    if (trip.reference !== reference || !Number.isFinite(trip.confirmedAt) ||
        !Number.isInteger(trip.stay.rooms) || trip.stay.rooms < 1 ||
        (trip.payment.method !== "card" && trip.payment.method !== "wallet") ||
        strings.some(value => typeof value !== "string" || !value)) return null;
    return trip;
  } catch {
    return null;
  }
}

export function saveDemoHotelTrip(
  bookings: Storage,
  checkout: Storage,
  checkoutKey: string,
  details: Omit<DemoHotelTrip, "reference" | "confirmedAt">,
): DemoHotelTrip {
  const existingReference = checkout.getItem(checkoutKey);
  const existing = existingReference && getDemoHotelTrip(bookings, existingReference);
  if (existing) return existing;
  const reference = existingReference && referencePattern.test(existingReference)
    ? existingReference
    : "DEMO-" + crypto.randomUUID().replaceAll("-", "").slice(0, 16).toUpperCase();
  const trip = { ...details, reference, confirmedAt: Date.now() };
  checkout.setItem(checkoutKey, reference);
  bookings.setItem(bookingPrefix + reference, JSON.stringify(trip));
  return trip;
}

export function listDemoHotelTrips(storage: Storage) {
  const trips: DemoHotelTrip[] = [];
  for (let index = 0; index < storage.length; index++) {
    const key = storage.key(index);
    if (!key?.startsWith(bookingPrefix)) continue;
    const trip = getDemoHotelTrip(storage, key.slice(bookingPrefix.length));
    if (trip) trips.push(trip);
  }
  return trips.sort((first, second) => second.confirmedAt - first.confirmedAt);
}
