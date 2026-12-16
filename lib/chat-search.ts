import type { Flight, SearchResult, Stay, TripQuery } from "./demo";
import type { FlightPreferences } from "./chat-intent";
import type { StayFilters } from "./stays";

export type ChatSearch = {
  prompt: string;
  query: TripQuery | null;
  flights?: FlightPreferences;
  stays?: StayFilters;
  airportStay?: boolean;
  amendment?: boolean;
  recheckFlight?: Flight;
  recheckStay?: Stay;
  stayAfterFlight?: string;
  discovery?: { origin?: string; departure?: string };
};

export async function requestChatSearch(input: ChatSearch, today: string, home: string, rate: number, fetcher = fetch): Promise<SearchResult> {
  const response = await fetcher("/api/plan", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      prompt: input.prompt, query: input.query, today, rate,
      origin: input.discovery?.origin ?? home, departure: input.discovery?.departure,
      discovery: Boolean(input.discovery),
    }),
    signal: AbortSignal.timeout(12000),
  });
  const data = await response.json();
  if (!response.ok) {
    if (response.status === 400 && typeof data?.reply === "string") return { ok: false, reply: data.reply };
    throw new Error("Search unavailable");
  }
  if (data?.source !== "sample") throw new Error("Search source unverified");
  if (data.ok === false && typeof data.reply === "string" && Array.isArray(data.ideas) && input.discovery) return data;
  if (data.ok === true && data.query && Array.isArray(data.flights) && Array.isArray(data.stays)) return data;
  throw new Error("Unexpected search response");
}
