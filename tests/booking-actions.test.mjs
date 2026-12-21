import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";

registerHooks({
  resolve(specifier, context, next) {
    if (specifier.startsWith("@/")) return next(new URL("../" + specifier.slice(2) + ".ts", import.meta.url).href, context);
    if (specifier === "next/server") return next("next/server.js", context);
    if (specifier.startsWith("./") && !specifier.endsWith(".ts") && context.parentURL?.startsWith(new URL("../lib/", import.meta.url).href)) return next(specifier + ".ts", context);
    return next(specifier, context);
  },
});

const { bookingAction, bookingReviewData, comparisonPositions, checkSelectedFlight, checkSelectedRoom } = await import("../lib/booking-actions.ts");
const { advanceFlightIntake, advanceStayIntake, updateFlightPreferences, matchingSampleFlights } = await import("../lib/chat-intent.ts");
const { bookStay, hotelInfo, hotelRooms, filterStays, parseStayFilters } = await import("../lib/stays.ts");
const { requestChatSearch } = await import("../lib/chat-search.ts");
const { POST } = await import("../app/api/plan/route.ts");

const today = "2026-12-16";
const api = (url, init) => POST(new Request("http://localhost" + url, init));
const search = (prompt, query) => requestChatSearch({ prompt, query }, today, "LON", 1, api);
const flightQuery = advanceFlightIntake("One way flight from London to Dubai departing 20 January for 2 adults", today).query;

test("selects and compares numbered options without enabling a booking action", () => {
  assert.deepEqual(bookingAction("Select flight 2", "hotel"), { kind: "select", product: "flight", index: 1 });
  assert.deepEqual(bookingAction("Pick second", "hotel"), { kind: "select", product: "hotel", index: 1 });
  assert.deepEqual(comparisonPositions("Compare flights 1, 2 and 3"), [0, 1, 2]);
  assert.deepEqual(comparisonPositions("Compare 2 and 3"), [1, 2]);
  assert.deepEqual(bookingAction("Back to options", "hotel"), { kind: "return" });
  assert.deepEqual(bookingAction("Review my trip", "flight"), { kind: "review" });
  for (const prompt of ["Confirm booking", "Book it", "Pay now", "Charge my card", "Yes, confirm my booking"]) {
    assert.deepEqual(bookingAction(prompt, "flight"), { kind: "consequential" });
  }
  assert.equal(bookingAction("Book a flight from London to Dubai", "flight"), undefined);
});

test("search endpoint to flight and hotel comparison to a combined sample review", async () => {
  const flightSearch = await search("Find flights", flightQuery);
  assert.equal(flightSearch.ok, true);
  const stops = updateFlightPreferences({}, "Direct flights only", 1);
  assert.ok(matchingSampleFlights(flightSearch.flights, stops).every(option => option.stops === 0));

  const stayQuery = advanceStayIntake("Hotel in Dubai check-in 20 January for 3 nights and 1 room", today, undefined, flightQuery).query;
  const hotelSearch = await search("Find stays", stayQuery);
  assert.equal(hotelSearch.ok, true);
  const available = filterStays(hotelSearch.stays, stayQuery, parseStayFilters("5-star hotels", {}, 1));
  assert.ok(available.length);
  const stay = available[0];
  const room = hotelRooms(stay, stayQuery)[0];
  const selectedRoom = bookStay(stay, stayQuery, room, room.rates[0]);
  const flight = flightSearch.flights[0];
  const review = bookingReviewData(flight, selectedRoom);
  assert.equal(review.status, "sample-selection");
  assert.equal(review.subtotal, flight.priceGBP + selectedRoom.pricePerNightGBP * 3);
  assert.equal(review.separateCityTax, hotelInfo(stay, stayQuery).cityTaxGBP);
  assert.equal(bookingReviewData(flight).subtotal, flight.priceGBP);
  assert.equal(bookingReviewData(undefined, selectedRoom).subtotal, review.stayTotal);
  assert.equal(bookingReviewData(undefined, selectedRoom, true).status, "sample-selection");
  assert.equal(bookingReviewData().status, "empty");
  const restrictiveBudget = parseStayFilters("Stays under £1 total", {}, 1);
  assert.equal(filterStays(hotelSearch.stays, stayQuery, restrictiveBudget).length, 0);
  assert.equal(filterStays(hotelSearch.stays, stayQuery, {}).length, hotelSearch.stays.length);
  assert.equal(bookingReviewData(flight, selectedRoom, true).status, "selection-expired");
  assert.equal(checkSelectedRoom(selectedRoom, hotelSearch.stays, stayQuery).status, "unchanged");
  assert.equal(checkSelectedRoom(selectedRoom, [{ ...stay, pricePerNightGBP: stay.pricePerNightGBP + 10 }], stayQuery).status, "price-changed");
  assert.equal(checkSelectedRoom(selectedRoom, [], stayQuery).status, "missing");
});

test("refresh identifies unchanged, repriced and missing fares without confirming one", async () => {
  const first = await search("Find flights", flightQuery);
  const selected = first.flights[0];
  const refreshed = await search("Refresh flight results", flightQuery);
  assert.equal(checkSelectedFlight(selected, refreshed.flights).status, "unchanged");
  const repriced = { ...selected, priceGBP: selected.priceGBP + 10 };
  assert.deepEqual(checkSelectedFlight(selected, [repriced]), { status: "price-changed", old: selected.priceGBP, current: repriced.priceGBP });
  assert.equal(checkSelectedFlight(selected, [{ ...selected, depTime: "23:00" }]).status, "missing");
});

test("failed and unverified search responses expose no fabricated options", async () => {
  const input = { prompt: "Search flights", query: flightQuery };
  const invalid = await search(input.prompt, { ...flightQuery, date: "2025-01-20" });
  assert.equal(invalid.ok, false);
  assert.equal(invalid.ideas, undefined);
  await assert.rejects(requestChatSearch(input, today, "LON", 1, async () => new Response("Unavailable", { status: 503 })));
  await assert.rejects(requestChatSearch(input, today, "LON", 1, async () => Response.json({ ok: true, flights: [] })), /unverified/);
  assert.equal((await requestChatSearch(input, today, "LON", 1, api)).ok, true);
});
