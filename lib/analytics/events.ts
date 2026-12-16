export const EVENT_NAMES = [
  "conversation_started", "message_sent", "intent_identified", "destination_searched",
  "flight_search_performed", "hotel_search_performed", "search_results_displayed",
  "filters_applied", "result_card_viewed", "option_selected", "options_compared",
  "criteria_modified", "booking_initiated", "booking_stage_viewed", "booking_completed", "booking_abandoned",
  "api_error", "booking_error",
] as const;
export type EventName = typeof EVENT_NAMES[number];
export type Product = "flight" | "hotel";
export type Mode = "demo" | "live";
export const FILTERS = ["direct", "price", "stars", "breakfast", "refundable", "style", "airline", "time", "baggage", "sort", "reset"] as const;
export type Filter = typeof FILTERS[number];
export const BUDGETS = ["under_100", "100_249", "250_499", "500_999", "1000_plus"] as const;
export type Budget = typeof BUDGETS[number];
export type EventMeta = {
  product?: Product;
  destination?: string;
  intent?: "flight" | "hotel" | "trip" | "discovery" | "refinement";
  option?: string;
  nonstop?: boolean;
  cabin?: string;
  stars?: number;
  budget?: Budget;
  budgetScope?: "flight_total" | "stay_total" | "stay_nightly" | "discovery";
  filters?: Filter[];
  count?: number;
  stage?: "review" | "guests" | "checkout" | "confirmation";
  reason?: "departed" | "edited" | "left" | "expired" | "validation" | "unavailable" | "network";
};

export type ClientEvent = {
  id: string;
  ts: number;
  name: EventName;
  session: string;
  conversation: string;
  search?: string;
  booking?: string;
  meta: EventMeta;
};
export type AnalyticsEvent = ClientEvent & { subject: string; mode: Mode };

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const conversationId = /^(?:[a-z0-9]{1,13}-[a-z0-9]{1,8}|[0-9a-f-]{36})$/i;
const fields = {
  conversation_started: [], message_sent: [], intent_identified: ["intent"],
  destination_searched: ["product", "destination", "budget", "budgetScope"],
  flight_search_performed: ["product", "destination", "budget", "budgetScope"],
  hotel_search_performed: ["product", "destination", "budget", "budgetScope"],
  search_results_displayed: ["product", "count"],
  filters_applied: ["product", "filters", "budget", "budgetScope"],
  result_card_viewed: ["product", "option", "nonstop", "cabin", "stars"],
  option_selected: ["product", "option", "nonstop"],
  options_compared: ["product", "count"], criteria_modified: ["product", "destination"],
  booking_initiated: ["product", "stage"], booking_stage_viewed: ["product", "stage"], booking_completed: ["product", "stage"],
  booking_abandoned: ["product", "stage", "reason"], api_error: ["product", "reason"],
  booking_error: ["product", "stage", "reason"],
} satisfies Record<EventName, readonly (keyof EventMeta)[]>;

const searchEvents: EventName[] = [
  "destination_searched", "flight_search_performed", "hotel_search_performed", "search_results_displayed",
  "filters_applied", "result_card_viewed", "option_selected", "options_compared", "criteria_modified",
];
const bookingEvents: EventName[] = ["booking_initiated", "booking_stage_viewed", "booking_completed", "booking_abandoned"];

export function budgetBand(amount: number): Budget | undefined {
  if (!Number.isFinite(amount) || amount < 0) return;
  if (amount < 100) return "under_100";
  if (amount < 250) return "100_249";
  if (amount < 500) return "250_499";
  if (amount < 1000) return "500_999";
  return "1000_plus";
}

function object(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
}
function includes(values: readonly string[], value: unknown): boolean {
  return typeof value === "string" && values.includes(value);
}

export function validateEvent(input: unknown, now: number): ClientEvent | null {
  const event = object(input);
  if (!event || !includes(EVENT_NAMES, event.name)) return null;
  const name = event.name as EventName;
  if (typeof event.id !== "string" || !UUID.test(event.id) || typeof event.session !== "string" || !UUID.test(event.session)) return null;
  if (typeof event.conversation !== "string" || !conversationId.test(event.conversation)) return null;
  if (typeof event.ts !== "number" || !Number.isSafeInteger(event.ts) || event.ts < now - 86400000 || event.ts > now + 60000) return null;
  if ((searchEvents.includes(name) || event.search !== undefined) && (typeof event.search !== "string" || !UUID.test(event.search))) return null;
  if ((bookingEvents.includes(name) || event.booking !== undefined) && (typeof event.booking !== "string" || !UUID.test(event.booking))) return null;
  const meta = object(event.meta);
  if (!meta || Object.keys(meta).some(key => !(fields[name] as readonly string[]).includes(key))) return null;
  if (meta.product !== undefined && !includes(["flight", "hotel"], meta.product)) return null;
  if (meta.destination !== undefined && (typeof meta.destination !== "string" || !/^[A-Z]{3}$/.test(meta.destination))) return null;
  if (meta.intent !== undefined && !includes(["flight", "hotel", "trip", "discovery", "refinement"], meta.intent)) return null;
  if (meta.option !== undefined && (typeof meta.option !== "string" || !/^[fs]\d{1,4}$/.test(meta.option))) return null;
  if (meta.cabin !== undefined && !includes(["Economy", "Premium Economy", "Business", "First"], meta.cabin)) return null;
  if (meta.stars !== undefined && (typeof meta.stars !== "number" || ![3, 4, 5].includes(meta.stars))) return null;
  if (meta.nonstop !== undefined && typeof meta.nonstop !== "boolean") return null;
  if (meta.budget !== undefined && !includes(BUDGETS, meta.budget)) return null;
  if (meta.budgetScope !== undefined && !includes(["flight_total", "stay_total", "stay_nightly", "discovery"], meta.budgetScope)) return null;
  if (meta.filters !== undefined && (!Array.isArray(meta.filters) || meta.filters.length > FILTERS.length || !meta.filters.every(value => includes(FILTERS, value)))) return null;
  if (meta.count !== undefined && (typeof meta.count !== "number" || !Number.isSafeInteger(meta.count) || meta.count < 0 || meta.count > 10000)) return null;
  if (meta.stage !== undefined && !includes(["review", "guests", "checkout", "confirmation"], meta.stage)) return null;
  if (meta.reason !== undefined && !includes(["departed", "edited", "left", "expired", "validation", "unavailable", "network"], meta.reason)) return null;
  if (name === "intent_identified" && !meta.intent) return null;
  if (["result_card_viewed", "option_selected"].includes(name) && (!meta.product || !meta.option)) return null;
  if (name === "flight_search_performed" && meta.product !== "flight" || name === "hotel_search_performed" && meta.product !== "hotel") return null;
  if (bookingEvents.includes(name) && (!meta.product || !meta.stage || !event.search)) return null;

  return {
    id: event.id, ts: event.ts, session: event.session, conversation: event.conversation, name,
    search: typeof event.search === "string" ? event.search : undefined,
    booking: typeof event.booking === "string" ? event.booking : undefined,
    meta: meta as EventMeta,
  };
}
