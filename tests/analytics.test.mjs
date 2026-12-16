import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { registerHooks } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

registerHooks({ resolve(specifier, context, next) {
  if (context.parentURL?.includes("/analytics/") && specifier.startsWith(".") && !specifier.endsWith(".ts")) return next(specifier + ".ts", context);
  return next(specifier, context);
} });

const { validateEvent } = await import("../lib/analytics/events.ts");
const { analyseEvents } = await import("../lib/analytics/insights.ts");
const { learnSignal, suggestedSignals, prioritizeFlights } = await import("../lib/analytics/signals.ts");
const { requestedBudget } = await import("../lib/analytics/travel-events.ts");
const { openAnalytics } = await import("../lib/analytics/store.ts");
const { signedConsent, CONSENT_SECONDS, COOKIE } = await import("../lib/analytics/server.ts");
const { POST: ingest } = await import("../app/api/analytics/route.ts");
const { POST: consent } = await import("../app/api/analytics/consent/route.ts");
const { GET: insights } = await import("../app/api/analytics/insights/route.ts");
const session = randomUUID();
const conversation = randomUUID();
const search = randomUUID();
const booking = randomUUID();
const subject = randomUUID();
const timestamp = Date.now() - 10000;
const event = (name, meta = {}, fields = {}) => ({ id: randomUUID(), name, ts: timestamp, session, conversation, meta, ...fields });
const wrap = events => events.map(value => ({ ...value, subject, mode:"demo" }));
const itinerary = [
  event("conversation_started"),
  event("message_sent"),
  event("intent_identified", { intent:"hotel" }),
  event("destination_searched", { product:"hotel", destination:"DXB" }, { search }),
  event("hotel_search_performed", { product:"hotel", destination:"DXB" }, { search }),
  event("search_results_displayed", { product:"hotel", count:4 }, { search }),
  event("result_card_viewed", { product:"hotel", option:"s1", stars:5 }, { search }),
  event("option_selected", { product:"hotel", option:"s1" }, { search }),
  event("booking_initiated", { product:"hotel", stage:"review" }, { search, booking }),
  event("booking_completed", { product:"hotel", stage:"confirmation" }, { search, booking }),
];

test("event allowlists reject user content and strip arbitrary envelope data", () => {
  const valid = validateEvent({ ...itinerary[1], userId:"guest@example.test", message:"Full text", mode:"live" }, Date.now());
  assert.deepEqual(valid, { ...itinerary[1], search: undefined, booking: undefined });
  assert.equal(validateEvent(event("message_sent", { text:"guest@example.test" }), Date.now()), null);
  assert.equal(validateEvent(event("option_selected", { product:"flight", option:"example@example.test" }, { search }), Date.now()), null);
  assert.equal(validateEvent(event("booking_completed",{product:"hotel"},{booking}), Date.now()), null);
  assert.equal(requestedBudget("under ₹30,000", 1), "250_499");
});

test("funnel attributes only ordered events for the same search and booking", () => {
  const result = analyseEvents(wrap(itinerary), Date.now());
  assert.deepEqual(Object.values(result.funnel), [1,1,1,1,1,1,1]);
  assert.equal(result.searchConversion, 1);
  assert.deepEqual(result.optionViews, [{key:"hotel/DXB/5",count:1}]);
  assert.deepEqual(result.destinations, [{key:"DXB",count:1}]);
  const wrongSearch = { ...itinerary.at(-1), search:randomUUID() };
  const interrupted = analyseEvents(wrap([...itinerary.slice(0,-1), wrongSearch]), Date.now() + 31 * 60000);
  assert.equal(interrupted.funnel.bookingCompleted, 0);
  assert.equal(interrupted.bookingDropOffs[0].key, "review");
  assert.equal(interrupted.inactiveAt[0].key, "bookingInitiated");
  const explicit = event("booking_abandoned", {product:"hotel",stage:"guests",reason:"left"}, {search,booking});
  assert.deepEqual(analyseEvents(wrap([...itinerary.slice(0,-1), explicit]), Date.now()).bookingDropOffs, [{key:"guests",count:1}]);
});

test("selection learning needs three distinct searches with a genuine routing choice", () => {
  let state = {};
  const selected = event("option_selected", { product:"flight", option:"f1", nonstop:true }, { search });
  assert.deepEqual(learnSignal(state, selected), {});
  for(let i=0;i<5;i++) state=learnSignal(state,selected,true);
  assert.equal(suggestedSignals(state).nonstop,false);
  for(let i=0;i<2;i++) state=learnSignal(state,{...selected,search:randomUUID()},true);
  const options=[{stops:1,priceGBP:50},{stops:0,priceGBP:80}];
  assert.equal(prioritizeFlights(options,state)[0].stops,0);
  state=learnSignal(state,{...selected,search:randomUUID(),meta:{...selected.meta,nonstop:false}},true);
  assert.equal(suggestedSignals(state).nonstop,false);
});

test("database rejects revoked consent, deduplicates batches and deletes data on withdrawal", () => {
  const store=openAnalytics(":memory:");
  try {
    const now=Date.now();
    assert.equal(store.ingestDemo(subject,itinerary,now),"consent_required");
    store.allow(subject, now+CONSENT_SECONDS*1000,now);
    assert.equal(store.ingestDemo(subject,itinerary,now),"ok");
    assert.equal(store.ingestDemo(subject,itinerary,now),"ok");
    assert.equal(store.readWindow(timestamp-1,now).length,itinerary.length);
    const expiredSubject=randomUUID();
    store.allow(expiredSubject,now-1,now);
    assert.equal(store.ingestDemo(expiredSubject,itinerary,now),"consent_required");
    store.revoke(subject);
    assert.deepEqual(store.readWindow(timestamp-1,now),[]);
    assert.equal(store.ingestDemo(subject,itinerary,now),"consent_required");
  } finally { store.close(); }
});

test("routes enforce origin, signed consent and report credentials, with demo-only conversion", async () => {
  const dir=mkdtempSync(join(tmpdir(),"mylz-analytics-test-"));
  process.env.MYLZ_ANALYTICS_DB=join(dir,"events.sqlite");
  process.env.MYLZ_ANALYTICS_SECRET=randomUUID()+randomUUID();
  process.env.MYLZ_ANALYTICS_REPORT_TOKEN=randomUUID()+randomUUID();
  const url="https://mylz.test";
  const post=(path,body,cookie,origin=url)=>new Request(url+path,{method:"POST",headers:{origin,...(cookie?{cookie}:{})},body:JSON.stringify(body)});
  const report=(token)=>new Request(url+"/api/analytics/insights",{headers:token?{authorization:"Bearer "+token}:{}});
  assert.equal((await ingest(post("/api/analytics",itinerary))).status,403);
  assert.equal((await consent(post("/api/analytics/consent",{enabled:true},undefined,"https://elsewhere.test"))).status,403);
  const enrollment=await consent(post("/api/analytics/consent",{enabled:true}));
  assert.equal(enrollment.status,204);
  const cookie=enrollment.headers.get("set-cookie").split(";")[0];
  const fake=COOKIE+"="+signedConsent(randomUUID(),Date.now()+60000,"wrong-secret");
  assert.equal((await ingest(post("/api/analytics",itinerary,fake))).status,403);
  const events=itinerary.map(value=>({...value,mode:"live",subject:"user@example.test"}));
  assert.equal((await ingest(post("/api/analytics",events,cookie))).status,204);
  assert.equal((await ingest(post("/api/analytics",events,cookie))).status,204);
  assert.equal((await insights(report())).status,403);
  const liveReport=await (await insights(report(process.env.MYLZ_ANALYTICS_REPORT_TOKEN))).json();
  assert.equal(liveReport.demo.funnel.bookingCompleted,1);
  assert.equal(liveReport.live.searchConversion,null);
  assert.equal((await consent(post("/api/analytics/consent",{enabled:false},cookie))).status,204);
  assert.equal((await ingest(post("/api/analytics",events,cookie))).status,403);
  assert.equal((await (await insights(report(process.env.MYLZ_ANALYTICS_REPORT_TOKEN))).json()).demo.searchCount,0);
  rmSync(dir,{recursive:true,force:true});
});

test("browser starts disabled, batches only opted-in events and stops on withdrawal", async context => {
  class Storage {
    values = new Map();
    getItem(key) { return this.values.get(key) ?? null; }
    setItem(key,value) { this.values.set(key,String(value)); }
    removeItem(key) { this.values.delete(key); }
  }
  Object.defineProperties(globalThis, {
    window: { value: new EventTarget(), configurable: true },
    localStorage: { value: new Storage(), configurable: true },
    sessionStorage: { value: new Storage(), configurable: true },
  });
  const requests = [];
  context.mock.method(globalThis,"fetch",async (url, options) => {
    requests.push({url, body:JSON.parse(options.body)});
    return new Response(null,{status:204});
  });
  const sdk = await import("../lib/analytics/client.ts");
  sdk.track(conversation,"message_sent");
  await sdk.flushAnalytics();
  assert.equal(requests.length,0);
  assert.equal(await sdk.changeAnalyticsConsent(true),true);
  sdk.track(conversation,"message_sent");
  sdk.track(conversation,"result_card_viewed",{product:"flight",option:"f1"},{search,once:search+"/f1"});
  sdk.track(conversation,"result_card_viewed",{product:"flight",option:"f1"},{search,once:search+"/f1"});
  await sdk.flushAnalytics();
  assert.deepEqual(requests[1].body.map(value=>value.name),["conversation_started","message_sent","result_card_viewed"]);
  assert.ok(requests[1].body.every(value=>!Object.hasOwn(value,"subject")));
  assert.equal(await sdk.changeAnalyticsConsent(false),true);
  sdk.track(conversation,"message_sent");
  await sdk.flushAnalytics();
  assert.deepEqual(requests.map(row=>row.url),["/api/analytics/consent","/api/analytics","/api/analytics/consent"]);
  for (const name of ["window","localStorage","sessionStorage"]) delete globalThis[name];
});

test("dashboard deduplicates starts, searches and paired booking events across sessions", () => {
  const resumed = randomUUID();
  const withDuplicates = [
    ...itinerary,
    { ...itinerary[0], session: resumed, id: randomUUID() },
    { ...itinerary[4], session: resumed, id: randomUUID() },
    itinerary[6],
    { ...itinerary[9], session: resumed, id: randomUUID() },
    event("intent_identified", { intent: "hotel" }),
    event("message_sent"),
    event("booking_error", { product: "hotel", reason: "expired" }),
  ];
  const report = analyseEvents(wrap(withDuplicates), Date.now());
  assert.deepEqual(report.summary, {
    conversations: 1, uniqueUsers: 1, flightSearches: 0, hotelSearches: 1, searchesViewed: 1,
    initialReviews: 1, completed: 1, abandoned: 0, inactiveAttempts: 0,
    engagementRate: 1, initiationRate: 1, completionRate: 1, abandonmentRate: 0, avgMessages: 2,
  });
  assert.deepEqual(report.intents, [{ key: "hotel", count: 1 }]);
  assert.deepEqual(report.bookingErrors, [{ key: "hotel/expired", count: 1 }]);
  assert.equal(report.daily[0].completions, 1);
  assert.equal(report.daily[0].messages, 2);
});

test("empty results, inactive booking and missing denominators stay distinct", () => {
  const empty = analyseEvents(wrap(itinerary.slice(0, 5).concat(event("search_results_displayed", { product: "hotel", count: 0 }, { search }))), Date.now());
  assert.equal(empty.summary.engagementRate, 0);
  assert.equal(empty.summary.completionRate, null);
  assert.equal(empty.summary.abandonmentRate, null);
  assert.equal(empty.funnel.resultsViewed, 0);
  const idle = analyseEvents(wrap(itinerary.slice(0, -1)), Date.now() + 31 * 60000);
  assert.equal(idle.summary.abandoned, 0);
  assert.equal(idle.summary.inactiveAttempts, 1);
  assert.equal(idle.summary.abandonmentRate, 0);
});

test("dashboard uses inclusive UTC calendar dates inside the reporting window", async () => {
  const { reportRange } = await import("../lib/analytics/report-range.ts");
  const now = Date.parse("2026-12-16T12:00:00Z");
  const params = (from, to) => new URLSearchParams({ from, to });
  const result = reportRange(params("2026-12-12", "2026-12-13"), now);
  assert.equal(result.days, 2);
  assert.equal(new Date(result.since).toISOString(), "2026-12-12T00:00:00.000Z");
  assert.equal(new Date(result.until).toISOString(), "2026-12-13T23:59:59.999Z");
  assert.equal(reportRange(params("2026-12-16", "2026-12-16"), now).until, now);
  assert.equal(reportRange(params("2026-11-16", "2026-12-16"), now), null);
  assert.equal(reportRange(params("2026-12-14", "2026-12-13"), now), null);
  assert.equal(reportRange(params("2026-11-31", "2026-12-12"), now), null);
});
