import { CITIES } from "./airports";
import type { Flight, Stay, TripQuery } from "./demo";
import { DISCOVERY_STYLES, type DiscoveryStyle } from "./destination-guides";
import { AMENITIES, hotelInfo, type Amenity, type StayFilters } from "./stays";
import type { FlightPreferences } from "./chat-intent";

export const PREFERENCE_STORAGE_KEY = "mylz-travel-preferences-v1";

export type TravelPreferences = {
  styles: DiscoveryStyle[];
  destinations: string[];
  airline?: string;
  stops?: "nonstop" | "connections";
  hotelCategory?: number;
  amenities: Amenity[];
  flightBudgetGBP?: number;
  nightlyBudgetGBP?: number;
  tripBudgetGBP?: number;
  timing?: "weekend" | "weekdays";
  flexibility?: "flexible" | "fixed";
  travelMonth?: number;
};

export function readTravelPreferences(value: unknown): TravelPreferences {
  const raw = value && typeof value === "object" ? value as Record<string, unknown> : {};
  function selected<T extends string>(field: string, allowed: readonly T[]): T[] {
    const values = raw[field];
    return Array.isArray(values) ? allowed.filter(entry => values.includes(entry)) : [];
  }
  const amount = (value: unknown) => typeof value === "number" && Number.isFinite(value) && value > 0 ? value : undefined;
  const airline = typeof raw.airline === "string" ? raw.airline.trim().slice(0, 60) : undefined;
  return {
    styles: selected("styles", DISCOVERY_STYLES),
    destinations: selected("destinations", CITIES.map(city => city.code)),
    airline: airline || undefined,
    stops: raw.stops === "nonstop" || raw.stops === "connections" ? raw.stops : undefined,
    hotelCategory: typeof raw.hotelCategory === "number" && [3, 4, 5].includes(raw.hotelCategory) ? raw.hotelCategory : undefined,
    amenities: selected("amenities", AMENITIES),
    flightBudgetGBP: amount(raw.flightBudgetGBP),
    nightlyBudgetGBP: amount(raw.nightlyBudgetGBP),
    tripBudgetGBP: amount(raw.tripBudgetGBP),
    timing: raw.timing === "weekend" || raw.timing === "weekdays" ? raw.timing : undefined,
    flexibility: raw.flexibility === "flexible" || raw.flexibility === "fixed" ? raw.flexibility : undefined,
    travelMonth: typeof raw.travelMonth === "number" && Number.isInteger(raw.travelMonth) && raw.travelMonth >= 1 && raw.travelMonth <= 12 ? raw.travelMonth : undefined,
  };
}

type Ranked<T> = { options: T[]; reasons: string[]; unmatched: string[] };

function rank<T>(
  options: T[], checks: { label: string; matches: (option: T) => boolean }[], preserveOrder = false,
): Ranked<T> {
  const scored = options.map(option => ({ option, reasons: checks.filter(check => check.matches(option)).map(check => check.label) }));
  if (!preserveOrder) scored.sort((a, b) => b.reasons.length - a.reasons.length);
  const unmatched = options.length ? checks.filter(check => !options.some(check.matches)).map(check => check.label) : [];
  return { options: scored.map(entry => entry.option), reasons: scored[0]?.reasons ?? [], unmatched };
}

export function rankFlights(options: Flight[], saved: TravelPreferences, trip: FlightPreferences): Ranked<Flight> {
  const checks: { label: string; matches: (option: Flight) => boolean }[] = [];
  if (saved.airline && !trip.airline) {
    const airline = saved.airline.toLowerCase();
    checks.push({ label: saved.airline, matches: item => item.airline.toLowerCase() === airline && (!item.onward || item.onward.airline.toLowerCase() === airline) });
  }
  if (saved.stops === "nonstop" && !trip.stops) {
    checks.push({ label: "nonstop routing", matches: item => item.stops === 0 && (!item.onward || item.onward.stops === 0) });
  }
  if (saved.flightBudgetGBP !== undefined && !trip.budget) {
    const limit = saved.flightBudgetGBP;
    checks.push({ label: "your saved flight budget", matches: item => item.priceGBP <= limit });
  }
  return rank(options, checks, Boolean(trip.sort));
}

export function rankStays(options: Stay[], query: TripQuery, saved: TravelPreferences, trip: StayFilters): Ranked<Stay> {
  const checks: { label: string; matches: (option: Stay) => boolean }[] = [];
  if (saved.hotelCategory && !trip.stars && !trip.style) {
    checks.push({ label: `${saved.hotelCategory}-star category`, matches: item => hotelInfo(item, query).stars === saved.hotelCategory });
  }
  if (saved.nightlyBudgetGBP !== undefined && trip.budgetPerNight === undefined && trip.maxTotal === undefined) {
    const limit = saved.nightlyBudgetGBP;
    checks.push({ label: "your saved nightly budget", matches: item => item.pricePerNightGBP <= limit });
  }
  for (const amenity of saved.amenities) {
    if (amenity === "Breakfast" && trip.breakfast !== undefined || trip.amenities?.includes(amenity)) continue;
    checks.push({ label: amenity, matches: item => amenity === "Breakfast" ? hotelInfo(item, query).breakfast : hotelInfo(item, query).amenities.includes(amenity) });
  }
  return rank(options, checks, Boolean(trip.sort));
}
