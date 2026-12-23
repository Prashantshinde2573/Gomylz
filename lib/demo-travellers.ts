import { fromISO, toISO, travelToday } from "./dates";
import type { TripQuery } from "./demo";

export const DEMO_BAG_PRICE_GBP = 25;

export type TravellerSlot = { child: boolean; flying: boolean; room?: number; label: string };
export type TravellerDetails = {
  given: string; family: string; gender: string; birth: string;
  nationality: string; passport: string; passportExpiry: string;
};
export type BookingContact = { email: string; phone: string };
export type CheckoutParty = { travellers: TravellerDetails[]; contact: BookingContact; kinds: string };

export const emptyTraveller: TravellerDetails = {
  given: "", family: "", gender: "", birth: "", nationality: "", passport: "", passportExpiry: "",
};

export function travellerSlots(flight: TripQuery | null, hotel: TripQuery | null): TravellerSlot[] {
  const adults = Math.max(flight?.adults ?? 0, hotel?.adults ?? 0, 1);
  const children = Math.max(flight?.children ?? 0, hotel?.children ?? 0);
  const rooms = hotel?.rooms ?? 1;
  return Array.from({ length: adults + children }, (_, index) => {
    const child = index >= adults;
    const hotelGuest = hotel && index < adults
      ? index < hotel.adults
      : Boolean(hotel && child && index - adults < hotel.children);
    return {
      child,
      flying: Boolean(flight && (child ? index - adults < flight.children : index < flight.adults)),
      room: hotelGuest ? 1 + (child ? index - adults : index) % rooms : undefined,
      label: index === 0 ? "Lead traveller" : child ? `Child ${index - adults + 1}` : `Adult ${index + 1}`,
    };
  });
}

function validDate(date: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(date) && toISO(fromISO(date)) === date;
}

function adultAt(birth: string, date: string) {
  const age = Number(date.slice(0, 4)) - Number(birth.slice(0, 4)) - Number(date.slice(5) < birth.slice(5));
  return age >= 18;
}

export function travellerError(
  person: TravellerDetails, slot: TravellerSlot, travelDate: string, passportThrough?: string, contact?: BookingContact,
) {
  if (!person.given.trim() || !person.family.trim() || !["Male", "Female"].includes(person.gender)) return "Enter the traveller’s name and gender as shown on their ID.";
  if (!validDate(person.birth) || person.birth > travelToday() || person.birth >= travelDate || adultAt(person.birth, travelDate) === slot.child) {
    return slot.child ? "Enter a valid date of birth for a traveller under 18." : "Enter a valid date of birth for a traveller aged 18 or over.";
  }
  if (passportThrough) {
    if (!/^[A-Z0-9]{5,14}$/i.test(person.passport.trim())) return "Enter a passport number with 5–14 letters or digits.";
    if (!person.nationality.trim()) return "Enter the nationality on the passport.";
    if (!validDate(person.passportExpiry) || person.passportExpiry < passportThrough) return "Enter a passport expiry date valid through the last flight.";
  }
  if (contact) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact.email.trim())) return "Enter a valid lead traveller email.";
    if (!/^\+[1-9]\d{6,14}$/.test(contact.phone.replace(/[\s()-]/g, ""))) return "Enter a phone number starting with + and the country code.";
  }
  return "";
}

export function fictionalTraveller(slot: TravellerSlot, index: number, travelDate: string): TravellerDetails {
  const year = Number(travelDate.slice(0, 4));
  return { given: index ? `Demo ${slot.child ? "Child" : "Adult"}` : "Demo", family: index ? `Guest ${index + 1}` : "Guest",
    gender: index % 2 ? "Female" : "Male", birth: `${year - (slot.child ? 9 : 31)}-05-17`,
    nationality: "Indian", passport: `DEMO000${index + 1}`, passportExpiry: `${year + 5}-12-31` };
}
