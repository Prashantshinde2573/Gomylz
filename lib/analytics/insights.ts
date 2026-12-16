import type { AnalyticsEvent, Product } from "./events";

export const DASHBOARD_STAGES = ["chatStarted", "searchInitiated", "resultsViewed", "optionSelected", "bookingInitiated", "bookingCompleted"] as const;
const stages = ["chatStarted", "intentIdentified", "searchInitiated", "resultsViewed", "optionSelected", "bookingInitiated", "bookingCompleted"] as const;
type Stage = typeof stages[number];
type Search = { product: Product; destination?: string; step: number; eligible: boolean; viewed: boolean };
type Attempt = { search: string; state: "open" | "complete" | "abandoned"; stage: string };
type Conversation = {
  last: number; started: boolean; intent: boolean; messages: number; search: Map<string, Search>; bookings: Map<string, Attempt>;
};
export type DailyActivity = { date: string; conversations: number; messages: number; flights: number; hotels: number; views: number; bookings: number; completions: number };
const increment = (counts: Map<string, number>, key: string) => counts.set(key, (counts.get(key) ?? 0) + 1);
const top = (counts: Map<string, number>) => [...counts.entries()]
  .sort(([first, a], [second, b]) => b - a || first.localeCompare(second))
  .slice(0, 10).map(([key, count]) => ({ key, count }));
export const ratio = (numerator: number, denominator: number) => denominator ? numerator / denominator : null;

export function analyseEvents(events: AnalyticsEvent[], now: number, idleMs = 30 * 60 * 1000) {
  const conversations = new Map<string, Conversation>();
  const subjects = new Set<string>();
  const received = new Set<string>();
  const daily = new Map<string, DailyActivity>();
  const destinations = new Map<string, number>();
  const budgets = new Map<string, number>();
  const filters = new Map<string, number>();
  const optionViews = new Map<string, number>();
  const bookingDropOffs = new Map<string, number>();
  const errors = new Map<string, number>();
  const bookingErrors = new Map<string, number>();
  const intents = new Map<string, number>();
  const searched = new Set<string>();
  const classifiedBudgets = new Set<string>();
  const viewed = new Set<string>();
  const intentSeen = new Set<string>();
  let flightSearches = 0, hotelSearches = 0, modifications = 0;

  for (const event of [...events].sort((a, b) => a.ts - b.ts)) {
    const eventKey = event.subject + "/" + event.id;
    if (received.has(eventKey)) continue;
    received.add(eventKey);
    subjects.add(event.subject);
    const key = event.subject + "/" + event.conversation;
    const conversation = conversations.get(key) ?? { last: 0, started: false, intent: false, messages: 0, search: new Map(), bookings: new Map() };
    conversations.set(key, conversation);
    conversation.last = event.ts;
    const date = new Date(event.ts).toISOString().slice(0, 10);
    const day = daily.get(date) ?? { date, conversations: 0, messages: 0, flights: 0, hotels: 0, views: 0, bookings: 0, completions: 0 };
    daily.set(date, day);
    const { name, meta, search, booking } = event;
    const searchState = search ? conversation.search.get(search) : undefined;
    const attempt = booking ? conversation.bookings.get(booking) : undefined;

    if (name === "conversation_started" && !conversation.started) {
      conversation.started = true;
      day.conversations++;
    }
    if (name === "message_sent") {
      conversation.messages++;
      day.messages++;
    }
    if (name === "intent_identified" && meta.intent) {
      conversation.intent = true;
      const intentKey = key + "/" + meta.intent;
      if (!intentSeen.has(intentKey)) {
        intentSeen.add(intentKey);
        increment(intents, meta.intent);
      }
    }
    const startedSearch = name === "flight_search_performed" || name === "hotel_search_performed";
    if (startedSearch && search && !searchState) {
      const product = name === "flight_search_performed" ? "flight" : "hotel";
      conversation.search.set(search, { product, destination: meta.destination, eligible: conversation.started, step: 1, viewed: false });
      if (product === "flight") { flightSearches++; day.flights++; }
      else { hotelSearches++; day.hotels++; }
    }
    const sameProduct = searchState && (!meta.product || meta.product === searchState.product);
    if (sameProduct && (name === "search_results_displayed" && meta.count !== 0 || name === "result_card_viewed") && !searchState.viewed) {
      searchState.viewed = true;
      searchState.step = 2;
      day.views++;
    }
    if (sameProduct && name === "option_selected" && searchState.step === 2) searchState.step = 3;
    if (sameProduct && name === "booking_initiated" && search && booking && !attempt) {
      conversation.bookings.set(booking, { search, state: "open", stage: meta.stage ?? "review" });
      if (searchState.step >= 3) searchState.step = Math.max(searchState.step, 4);
      day.bookings++;
    }
    if (sameProduct && attempt?.search === search && attempt?.state === "open") {
      if (name === "booking_stage_viewed") attempt.stage = meta.stage ?? attempt.stage;
      if (name === "booking_completed" && meta.stage === "confirmation") {
        attempt.state = "complete";
        if (searchState.step >= 4) searchState.step = 5;
        day.completions++;
      }
      if (name === "booking_abandoned") {
        attempt.state = "abandoned";
        attempt.stage = meta.stage ?? attempt.stage;
      }
    }

    if ((name === "destination_searched" || startedSearch) && meta.destination && search) {
      const label = key + "/" + search + "/" + meta.destination;
      if (!searched.has(label)) { searched.add(label); increment(destinations, meta.destination); }
    }
    if (meta.budget && (name === "filters_applied" || startedSearch || name === "destination_searched" && !meta.product)) {
      const category = (meta.budgetScope ?? "unspecified") + "/" + meta.budget;
      const observation = key + "/" + (search ?? event.id) + "/" + category;
      if (!classifiedBudgets.has(observation)) { classifiedBudgets.add(observation); increment(budgets, category); }
    }
    if (name === "filters_applied") for (const filter of new Set(meta.filters)) if (filter !== "reset") increment(filters, (meta.product ?? "unknown") + "/" + filter);
    if (name === "result_card_viewed" && meta.option && search && sameProduct) {
      const view = key + "/" + search + "/" + meta.option;
      if (!viewed.has(view)) {
        viewed.add(view);
        const profile = searchState.product === "flight"
          ? [meta.cabin ?? "unknown", meta.nonstop === undefined ? "unknown" : meta.nonstop ? "nonstop" : "connecting"]
          : [meta.stars ?? "unknown"];
        increment(optionViews, [searchState.product, searchState.destination ?? "unknown", ...profile].join("/"));
      }
    }
    if (name === "criteria_modified") modifications++;
    if (name === "api_error" || name === "booking_error") increment(errors, name + "/" + (meta.reason ?? "unavailable"));
    if (name === "booking_error") increment(bookingErrors, [meta.product ?? "unknown", meta.reason ?? "unavailable"].join("/"));
  }

  const funnel = Object.fromEntries(stages.map(stage => [stage, 0])) as Record<Stage, number>;
  const inactiveAt = new Map<string, number>();
  let searchesViewed = 0, convertedSearches = 0, initiated = 0, completed = 0, abandoned = 0, inactiveAttempts = 0, messages = 0;
  for (const conversation of conversations.values()) {
    const inactive = now - conversation.last >= idleMs;
    let level = 0;
    for (const state of conversation.search.values()) {
      if (state.eligible) level = Math.max(level, state.step);
      if (state.viewed) searchesViewed++;
      if (state.step === 5) convertedSearches++;
    }
    if (conversation.started) {
      messages += conversation.messages;
      for (const stage of DASHBOARD_STAGES.slice(0, level + 1)) funnel[stage]++;
      if (conversation.intent) funnel.intentIdentified++;
      if (inactive && level < 5) {
        const last = level === 0 && conversation.intent ? "intentIdentified" : DASHBOARD_STAGES[level];
        increment(inactiveAt, last);
      }
    }
    for (const attempt of conversation.bookings.values()) {
      initiated++;
      if (attempt.state === "complete") completed++;
      if (attempt.state === "abandoned") abandoned++;
      if (attempt.state === "open" && inactive) inactiveAttempts++;
      if (attempt.state === "abandoned" || attempt.state === "open" && inactive) increment(bookingDropOffs, attempt.stage);
    }
  }
  const searchCount = flightSearches + hotelSearches;
  return {
    funnel, inactiveAt: top(inactiveAt), bookingDropOffs: top(bookingDropOffs),
    destinations: top(destinations), budgets: top(budgets), filters: top(filters), intents: top(intents),
    optionViews: top(optionViews), errors: top(errors), bookingErrors: top(bookingErrors), modifications, searchCount, convertedSearches,
    searchConversion: ratio(convertedSearches, searchCount),
    summary: {
      conversations: funnel.chatStarted, uniqueUsers: subjects.size, flightSearches, hotelSearches, searchesViewed,
      initialReviews: initiated, completed, abandoned, inactiveAttempts,
      engagementRate: ratio(searchesViewed, searchCount),
      initiationRate: ratio(funnel.bookingInitiated, funnel.chatStarted),
      completionRate: ratio(completed, initiated), abandonmentRate: ratio(abandoned, initiated),
      avgMessages: ratio(messages, funnel.chatStarted),
    },
    daily: [...daily.values()],
  };
}

export type AnalyticsReport = ReturnType<typeof analyseEvents>;
