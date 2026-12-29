"use client";

import Link from "next/link";
import { AssistantAvatar } from "@/components/conversation/AssistantAvatar";
import { FlightContext } from "@/components/conversation/FlightContext";
import { collectFlightIntake, conversationFlightQuestion, flightDraftFromQuery, type FlightDraft } from "@/lib/flight-intake";
import { Comparison } from "@/components/conversation/Comparison";
import { FlightSuggestions } from "@/components/conversation/FlightSuggestions";
import { ReplyChips } from "@/components/conversation/ReplyChips";
import { StaySuggestions } from "@/components/conversation/StaySuggestions";
import { BookingReview } from "@/components/conversation/BookingReview";
import { bookingAction, checkSelectedFlight, checkSelectedRoom, comparisonPositions } from "@/lib/booking-actions";
import { AnalyticsConsent } from "@/components/conversation/AnalyticsConsent";
import { useChatAnalytics } from "@/components/conversation/useChatAnalytics";
import { InChatCheckout } from "@/components/conversation/InChatCheckout";
import type { CheckoutParty } from "@/lib/demo-travellers";
import { demoTripCheckoutKey, getDemoTrip } from "@/lib/demo-booking";
import { filterMetadata } from "@/lib/analytics/travel-events";
import { budgetBand, type EventMeta, type Filter } from "@/lib/analytics/events";
import { readSignals } from "@/lib/analytics/client";
import { prioritizeFlights } from "@/lib/analytics/signals";
import { destinationActivity, discoveryUpdate, recommendDestinations, type DestinationIdea, type DiscoveryContext } from "@/lib/destination-discovery";
import { readTravelPreferences, rankFlights, rankStays } from "@/lib/travel-preferences";
import { useRouter } from "next/navigation";
import { ChevronDown, Menu, ShoppingBag, Plus, MessageSquare, UserRound } from "lucide-react";

import { StayCard } from "@/components/StayExperience";
import { filterStays, parseStayFilters, type StayFilters } from "@/lib/stays";
import { FlightOffer, departurePeriod } from "@/components/conversation/FlightOffer";
import { StayDatesInChat } from "@/components/StayDatesInChat";
import { StayMap } from "@/components/StayMap";
import { stayQuery, stayCityName } from "@/lib/stay-context";
import { stayQuestion, type StayIntake, type StayStep } from "@/lib/stay-intake";
import ui from "./workspace.module.css";
import { Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useCurrency } from "@/components/CurrencyProvider";
import { BagIcon, BedIcon, CalendarIcon, GridIcon, SparkleIcon, CalendarXIcon, ChevronLeftIcon, ChevronRightIcon, CloseIcon, FlyIcon, MicIcon, SuitcaseIcon, SwapIcon } from "@/components/Icons";
import { useSpeech } from "@/components/useSpeech";
import { DESTINATION_PHOTOS, HERO_POSTER, LOGO } from "@/lib/assets";
import { cityForPlace } from "@/lib/airports";
import { fmtDuration, fmtLong, fmtShort, travelToday, addDays } from "@/lib/dates";
import { makeStays, type Flight, type Idea, type SearchResult, type Stay, type TripQuery, travellersText } from "@/lib/demo";
import { scrollChatElement } from "@/lib/chat-scroll";
import { createChat, readChatSeed } from "@/lib/startChat";
import { advanceFlightIntake, advanceStayIntake, classifyChatIntent, matchingSampleFlights, splitTripRequest, stayIntakeFromQuery, updateFlightPreferences, wantsAirportStay, type FlightPreferences } from "@/lib/chat-intent";
import { requestChatSearch, type ChatSearch } from "@/lib/chat-search";
import { travelBudget } from "@/lib/travel-budget";

type Found = Extract<SearchResult, { ok: true }>;

const STAY_CHOICES = [
  { label: "Cheaper stays", prompt: "Show cheaper hotels" },
  { label: "Higher category", prompt: "Find a better hotel" },
  { label: "Compare", prompt: "Compare hotels" },
];
const FLIGHT_CHOICES = [
  { label: "Direct only", prompt: "Direct flights only" },
  { label: "Cheapest first", prompt: "Show me cheaper flights" },
  { label: "Compare", prompt: "Compare flights" },
];

type Message =
  | { id: number; role: "user"; text: string }
  | { id: number; role: "mylz"; text: string; toResults?: boolean; previousOffers?: string[]; ideas?: Idea[]; guides?: DestinationIdea[]; stayStep?: StayStep; support?: boolean; suggestions?: {label:string;prompt:string}[] };

const SEARCH_STEPS = [
  "Finding fares and stays",
  "Preparing baggage and fare details",
  "Preparing prices and trip options",
  "Sorting by what you asked for",
];
const PAGE = 6;
const HOLD_SECONDS = 25 * 60;

const TRIP_STARTERS = [
  { label: "Flights", icon: <FlyIcon />, prompt: "Find flights to " },
  { label: "Stays", icon: <BedIcon size={21} />, prompt: "Find a hotel in " },
  { label: "Flight + stay", icon: <SuitcaseIcon size={21} />, prompt: "Plan flights and a hotel in " },
  { label: "Explore", icon: <GridIcon size={21} />, prompt: "Suggest places for a long weekend" },
];

const DESTINATION_STARTERS = [
  { code: "LIS", label: "Lisbon", detail: "A long weekend", prompt: "Plan flights and a hotel for a long weekend in Lisbon." },
  { code: "ROM", label: "Rome", detail: "A city break", prompt: "Plan flights and a hotel for three nights in Rome." },
  { code: "TYO", label: "Tokyo", detail: "A week away", prompt: "Plan flights and a hotel for a week in Tokyo." },
];


const profile = readTravelPreferences(null);

export function ChatClient({ id }: { id: string }) {
  const { format, rate, home, currency } = useCurrency();
  const [hydrated, setHydrated] = useState(false);
  const retrySearch = useRef<ChatSearch | null>(null);
  const discovery = useRef<DiscoveryContext | null>(null);
  const pendingFlightPreferences = useRef<FlightPreferences>({});
  const pendingStayPreferences = useRef<StayFilters>({});
  const pendingAirportStay = useRef(false);
  const flightProgress=useRef<FlightDraft|null>(null);
  const stayProgress=useRef<StayIntake|null>(null);
  const [stayDraft,setStayDraft]=useState<StayIntake|null>(null);
  const expiresAt = useRef(Date.now() + HOLD_SECONDS * 1000);

  const router = useRouter();
  const [historyOpen, setHistoryOpen] = useState(false);
  const [history, setHistory] = useState<{id:string;title:string}[]>([]);
  const [sideView, setSideView] = useState<"results" | "cart">("results");
  const [tab, setTab] = useState<"chat" | "results">("chat");
  const [messages, setMessages] = useState<Message[]>([]);
  const [result, setResult] = useState<Found | null>(null);
  const [flights, setFlights] = useState<Flight[]>([]);
  const [searching, setSearching] = useState(false);
  const [sendSequence, setSendSequence] = useState(0);
  const [sendFeedback, setSendFeedback] = useState(false);
  useEffect(() => {
    if (!sendSequence) return;
    setSendFeedback(true);
    const timer = window.setTimeout(() => setSendFeedback(false), 650);
    return () => window.clearTimeout(timer);
  }, [sendSequence]);
  const [step, setStep] = useState(0);
  const [queue, setQueue] = useState<string[]>([]);
  const [draft, setDraft] = useState("");
  const [hotelQuery, setHotelQuery] = useState<TripQuery | null>(null);
  const [stayFilters, setStayFilters] = useState<StayFilters>({});
  const [stayFiltersOpen, setStayFiltersOpen] = useState(false);
  const budgetBeforeEdit = useRef("");
  const [stayDetails, setStayDetails] = useState<{stay:Stay;surface:"chat"|"results";view:"details"|"rooms"} | null>(null);
  const [stays, setStays] = useState<Stay[]>([]);
  const [stayView, setStayView] = useState<"list" | "map">("list");
  const [kind, setKind] = useState<"flights" | "stays">("flights");
  const [shown, setShown] = useState(3);
  const [staysShown, setStaysShown] = useState(4);
  const [details, setDetails] = useState<string | null>(null);
  const [picked, setPicked] = useState<{ flight?: Flight; stay?: Stay }>({});
  const [flightDraft, setFlightDraft] = useState<FlightDraft | null>(null);
  const flightPreferences = useRef<FlightPreferences>({});
  const [compareFlights, setCompareFlights] = useState<Flight[]>([]);
  const [compareStays, setCompareStays] = useState<Stay[]>([]);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [checkout, setCheckout] = useState<{
    flight?: Flight; stay?: Stay; flightQuery: TripQuery | null; hotelQuery: TripQuery | null; expiresAt: number;
  } | null>(null);
  const checkoutParty = useRef<CheckoutParty | undefined>(undefined);
  const reviewRef = useRef<HTMLDivElement>(null);
  const compareRef = useRef<HTMLDivElement>(null);
  const [login, setLogin] = useState<null | "entry" | "save" | "book">(null);
  const [secondsLeft, setSecondsLeft] = useState(HOLD_SECONDS);

  const nextId = useRef(1);
  const started = useRef(false);
  const workspaceRef = useRef<HTMLDivElement>(null);
  const resultsRef = useRef<HTMLElement>(null);
  const transcriptRef = useRef<HTMLDivElement>(null);
  const shortlistRef = useRef<HTMLDivElement>(null);
  const composerRef = useRef<HTMLInputElement>(null);
  const speech = useSpeech(setDraft);
  const telemetry = useChatAnalytics(id, workspaceRef);
  const { record, startSearch, showSearch, searchIds } = telemetry;
  const flightOrder = rankFlights(
    Object.keys(flightPreferences.current).length ? flights : prioritizeFlights(flights, readSignals()),
    profile, flightPreferences.current,
  );
  const stayOrder = hotelQuery ? rankStays(filterStays(stays, hotelQuery, stayFilters), hotelQuery, profile, stayFilters) : null;

  useEffect(() => {
    if (!reviewOpen) telemetry.endBooking("booking_abandoned", "left");
  }, [reviewOpen]);

  const say = useCallback((role: Message["role"], text: string, toResults = false, ideas?: Idea[], stayStep?: StayStep, suggestions?: {label:string;prompt:string}[], support = false, guides?: DestinationIdea[]) => {
    const message={id:nextId.current++,role,text,...(role==='mylz'?{toResults,ideas,guides,stayStep,suggestions,support}:{})} as Message;
    setMessages(items=>role==='mylz'&&items.at(-1)?.role==='mylz'&&items.at(-1)?.text===text?items:[...items,message]);
  }, []);

  const showStayMatches = useCallback((inventory: Stay[], query: TripQuery, filters: StayFilters, airport = false) => {
    const matches = filterStays(inventory, query, filters);
    const city = stayCityName(query);
    if (airport) {
      say("mylz", `I can’t verify airport proximity for the stays in ${city}. I’ve kept your dates and room details. Would you like to compare stays by price or hotel category?`, true, undefined, undefined, STAY_CHOICES);
    } else if (matches.length) {
      const ranking = filters.sort === "class" ? " Highest hotel category first." : filters.sort === "price" ? " Lowest price first." : "";
      say("mylz", `I found ${matches.length} ${matches.length === 1 ? "stay" : "stays"} in ${city}, ${fmtShort(query.date)} to ${fmtShort(query.returnDate!)}.${ranking}`, true, undefined, undefined, STAY_CHOICES);
    } else {
      say("mylz", `No stays in ${city} match those preferences. Your dates are still set.`, true, undefined, undefined, [{ label: "Clear hotel filters", prompt: "Clear hotel filters" }]);
    }
  }, [say]);

  const search = useCallback(async (input: ChatSearch) => {
    setSearching(true);
    setStep(0);
    const product = input.query?.kind === "hotel" ? "hotel" : "flight";
    const budget = filterMetadata(input.prompt, product, rate);
    const searchId = input.query
      ? startSearch(product, input.query.to.cityCode, { budget: budget.budget, budgetScope: budget.budgetScope }, Boolean(input.amendment))
      : undefined;
    try {
      const data = await requestChatSearch(input, travelToday(), home, rate);
      if (!data.ok) {
        if (!data.ideas) record("api_error", { product, reason: "validation" }, searchId);
        retrySearch.current = data.ideas ? null : input;
        const choices = data.ideas ? undefined : [{ label: "Back to options", prompt: "Back to options" }];
        say("mylz", data.reply, false, data.ideas, undefined, choices);
        return null;
      }
      retrySearch.current = null;
      const query = data.query;
      const empty = query.kind === "hotel" ? data.stays.length === 0 : data.flights.length === 0;
      if (empty) {
        say("mylz", "The search returned no options for those dates. You can adjust your dates or return to your previous options.",
          false, undefined, undefined, [
            { label: "Change dates", prompt: query.kind === "hotel" ? "Change my check-in" : "Change my departure" },
            { label: "Back to options", prompt: "Back to options" },
          ]);
        if (query.kind === "hotel") setStayDraft(stayIntakeFromQuery(query));
        else setFlightDraft(flightDraftFromQuery(query));
        return null;
      }

      discovery.current = null;
      showSearch(product, searchId);
      setSideView("results");
      setReviewOpen(false);
      setStayDetails(null);
      setDetails(null);

      if (data.query.kind === "hotel") {
        const filters = input.stays ?? parseStayFilters(input.prompt, {}, rate, undefined, data.query) ?? {};
        setResult(current => current && current.query.kind !== "hotel" ? current : data);
        setHotelQuery(data.query);
        setStays(data.stays);
        setStayFilters(filters);
        setCompareStays([]);
        const rechecked = input.recheckStay
          ? checkSelectedRoom(input.recheckStay, filterStays(data.stays, data.query, filters), data.query) : undefined;
        setPicked(current => ({ ...current, stay: rechecked?.status === "unchanged" ? rechecked.stay : undefined }));
        if (rechecked?.status === "price-changed") {
          say("mylz", "The selected stay changed from " + format(rechecked.old) + " to " + format(rechecked.current) + ". Select a room again to review the new amount.");
        } else if (rechecked?.status === "charges-changed") {
          say("mylz", "A separate charge changed on your selected room. Select the room again to review the new breakdown.");
        } else if (rechecked?.status === "missing") {
          say("mylz", "The selected room isn’t in the refreshed results. Review the available alternatives.");
        }
        showStayMatches(data.stays, data.query, filters, input.airportStay);
      } else {
        const preferences = input.flights ?? updateFlightPreferences({}, input.prompt, rate);
        flightPreferences.current = preferences;
        const matches = matchingSampleFlights(data.flights, preferences);
        setResult(data);
        setShown(3);
        setFlights(matches);
        setCompareFlights([]);
        const rechecked = input.recheckFlight ? checkSelectedFlight(input.recheckFlight, matches) : undefined;
        setPicked(current => ({ ...current, flight: rechecked?.status === "unchanged" ? rechecked.flight : undefined }));
        if (rechecked?.status === "price-changed") {
          say("mylz", "The selected fare changed from " + format(rechecked.old) + " to " + format(rechecked.current) + ". Select a flight again to review the new amount.");
        } else if (rechecked?.status === "missing") {
          say("mylz", "Your selected flight isn’t in the refreshed results. Compare the alternatives below.");
        }
        expiresAt.current = Date.now() + HOLD_SECONDS * 1000;
        setSecondsLeft(HOLD_SECONDS);
        const city = cityForPlace(data.query.onward?.to.code ?? data.query.to.code)?.city ?? data.query.to.label;
        if (matches.length) {
          say("mylz", `I found ${matches.length} flight ${matches.length === 1 ? "option" : "options"} to ${city}. Open a row to review the fare.`, true, undefined, undefined, FLIGHT_CHOICES);
        } else {
          const reply = data.flights.length
            ? "No flights match those preferences. Your route and dates are still set."
            : "I couldn’t find flights for those dates. Try another departure date.";
          const choices = data.flights.length ? [{ label: "Show all flights", prompt: "Show all flights" }] : [{ label: "Change departure", prompt: "Change my departure" }];
          say("mylz", reply, true, undefined, undefined, choices);
        }
      }
      return data;
    } catch {
      record("api_error", { product, reason: "network" }, searchId);
      retrySearch.current = input;
      say("mylz", "I couldn’t complete that search. Your trip details are still here. Try again in a moment.", false, undefined, undefined, [{ label: "Try again", prompt: "Retry search" }, { label: "Back to options", prompt: "Back to options" }]);
      return null;
    } finally {
      setSearching(false);
    }
  }, [home, rate, format, say, showStayMatches, record, showSearch, startSearch]);

  const advanceStay = useCallback(async (text: string, previous?: StayIntake, flight?: TripQuery, baseFilters?: StayFilters) => {
    const { draft: intake, question, query } = advanceStayIntake(text, travelToday(), previous, flight);
    const current = baseFilters ?? pendingStayPreferences.current;
    const changedCity = previous?.to && intake.to?.cityCode !== previous.to.cityCode;
    const filters = changedCity ? { ...current, area: undefined } : current;
    const airport = wantsAirportStay(text) || (!baseFilters && pendingAirportStay.current);
    pendingStayPreferences.current = parseStayFilters(text, filters, rate, undefined, intake.to ? {to:intake.to} : undefined) ?? filters;
    pendingAirportStay.current = airport;
    setFlightDraft(null);
    setSideView("results");
    setStayDetails(null);
    setReviewOpen(false);
    if (question || !query) {
      setStayDraft(intake);
      if (question) say("mylz", question.text, false, undefined, question.step);
      return;
    }
    setStayDraft(null);
    stayProgress.current = null;
    await search({ prompt: text || `Stays in ${stayCityName(query)}`, query, stays: pendingStayPreferences.current, airportStay: airport, amendment: Boolean(baseFilters && previous?.date) });
  }, [rate, say, search]);

  const handle = useCallback(async (text: string) => {
    const today = travelToday();
    const flightQuery = result?.query.kind === "hotel" ? undefined : result?.query;
    if (/^(?:retry search|try again|retry)[.!]?$/i.test(text.trim()) && retrySearch.current) {
      if ((retrySearch.current.query?.kind === "hotel") === (kind === "stays")) await search(retrySearch.current);
      else say("mylz", "Switch to the original category to retry that search.");
      return;
    }

    if (/^refresh (?:sample )?flight results[.!]?$/i.test(text.trim()) && kind === "flights" && flightQuery) {
      await search({
        prompt: "Refresh flight results", query: flightQuery,
        flights: flightPreferences.current, recheckFlight: picked.flight,
      });
      return;
    }
    if (/^refresh (?:sample )?(?:hotel|stay) results[.!]?$/i.test(text.trim()) && kind === "stays" && hotelQuery) {
      await search({ prompt: "Refresh stay results", query: hotelQuery, stays: stayFilters, recheckStay: picked.stay });
      return;
    }

    const action = bookingAction(text, kind === "stays" ? "hotel" : "flight");
    if (action?.kind === "consequential") {
      const demoSelection = picked.flight || (picked.stay?.booking && hotelQuery?.returnDate);
      say("mylz", demoSelection ? "Open your trip summary to review and confirm your booking." : "Live booking and payment are unavailable in this preview. Your selected options are still in your trip.", false, undefined, undefined, [{ label: "Review trip", prompt: "Review my trip" }], true);
      return;
    }
    if (action?.kind === "review") {
      openTripSummary();
      return;
    }
    if (action?.kind === "return") {
      showTripOptions();
      return;
    }
    if (action?.kind === "select") {
      if ((action.product === "hotel") !== (kind === "stays")) {
        say("mylz", `Switch to the ${action.product === "hotel" ? "Stays" : "Flights"} tab to select that option.`);
        return;
      }
      const selected = action.product === "flight"
        ? flightOrder.options[action.index] : stayOrder?.options[action.index];
      if (!selected) {
        say("mylz", "That option isn’t in your current results. Choose an option shown in the list.");
        return;
      }
      if ("flightNo" in selected) selectFlight(selected, false);
      else {
        selectStay(selected);
        say("mylz", "Choose a room and rate for " + selected.name + " to add it to your trip review.");
      }
      return;
    }

    const lastQuestion = messages.findLast(message => message.role === "mylz")?.text;
    const nightlyBudget = kind === "stays" && /nightly budget/i.test(lastQuestion ?? "") && travelBudget(text, rate, true) !== undefined && travelBudget(text, rate) === undefined;
    if (nightlyBudget) text = 'under ' + text.trim().replace(/[.!?]+$/, '') + ' per night';
    const intent = classifyChatIntent(text, {
      today, mode: kind, flightDraft: kind === "flights" ? flightDraft : null, stayDraft: kind === "stays" ? stayDraft : null, hasFlights: kind === "flights" && Boolean(flightQuery),
      hasStays: kind === "stays" && Boolean(hotelQuery), discovery: Boolean(discovery.current),
    });
    if (intent.kind === "stay" && kind === "flights" || intent.kind === "flight" && kind === "stays" ||
        intent.kind === "compare" && intent.mode !== "both" && intent.mode !== kind) {
      say("mylz", `Switch to the ${kind === "flights" ? "Stays" : "Flights"} tab to continue with that request.`);
      return;
    }
    if (intent.kind === "trip" && kind === "stays") {
      await advanceStay(splitTripRequest(text, today).stay || text, stayDraft ?? undefined, flightQuery);
      return;
    }
    if (intent.kind === "existing-booking") {
      say("mylz", "For an existing booking, open GoMylz and use the contact details in your confirmation. I can help with general booking questions here.", false, undefined, undefined, [{ label: "Booking help", prompt: "How do I book?" }], true);
      return;
    }
    if (intent.kind === "booking-help") {
      if (picked.flight || picked.stay) openTripSummary();
      else say("mylz", "Select a flight or room to review your trip. For a live booking, open GoMylz.", false, undefined, undefined, undefined, true);
      return;
    }
    if (intent.kind === "compare") {
      const positions = comparisonPositions(text);
      const explicitFlights = positions && intent.mode === "flights" ? positions.map(index => flightOrder.options[index]) : undefined;
      const explicitStays = positions && intent.mode === "stays" ? positions.map(index => stayOrder?.options[index]) : undefined;
      if (intent.mode === "both") {
        say("mylz", "Compare options within the selected tab. Switch tabs to compare the other category.");
        return;
      }
      if (positions && (positions.length < 2 || positions.length > 3 || explicitFlights?.some(option => !option) || explicitStays?.includes(undefined))) {
        say("mylz", "Choose two or three option numbers from the current results.");
        return;
      }
      const flightOptions = intent.mode === "stays" ? []
        : explicitFlights ?? (compareFlights.length >= 2 ? compareFlights : flightOrder.options.slice(0, 2));
      const stayOptions = intent.mode === "flights" || !hotelQuery ? []
        : explicitStays?.filter((stay): stay is Stay => Boolean(stay)) ?? (compareStays.length >= 2 ? compareStays : stayOrder?.options.slice(0, 2) ?? []);
      if (flightOptions.length < 2 && stayOptions.length < 2) {
        say("mylz", "I need at least two options for a comparison. Search first or clear a filter to see more options.", false, undefined, undefined, [{ label: "Find flights", prompt: "Find flights" }, { label: "Find stays", prompt: "Find stays" }]);
        return;
      }
      if (searchIds.flight && flightOptions.length >= 2) record("options_compared", { product: "flight", count: flightOptions.length }, searchIds.flight);
      if (searchIds.hotel && stayOptions.length >= 2) record("options_compared", { product: "hotel", count: stayOptions.length }, searchIds.hotel);
      setCompareFlights(flightOptions);
      setCompareStays(stayOptions);
      setReviewOpen(false);
        setTab("chat");
      say("mylz", "Here are the options side by side. For flights, check stops and baggage. For stays, compare the total and cancellation terms.");
      requestAnimationFrame(() => scrollChatElement(compareRef.current));
      return;
    }
    if (intent.kind === "greeting" || intent.kind === "thanks" || intent.kind === "clarify") {
      const reply = intent.kind === "greeting" ? "Hi! What are you planning?"
        : intent.kind === "thanks" ? "You’re welcome. I can help refine your options whenever you’re ready."
        : "Would you like to search for flights, find a stay, or explore destinations?";
      say("mylz", reply, false, undefined, undefined, [kind === "flights" ? { label: "Find flights", prompt: "Find flights" } : { label: "Find stays", prompt: "Find stays" }]);
      return;
    }
    if (intent.kind === "discovery" || intent.kind === "budget-discovery") {
      const next = discoveryUpdate(text, today, rate, discovery.current ?? undefined);
      next.origin ??= flightQuery?.from?.cityCode;
      discovery.current = next;
      setFlightDraft(null);
      setStayDraft(null);
      const { ideas, hasBudget, alternative, month } = recommendDestinations(next, profile);
      const reply = alternative ? "None of the guides match that travel style exactly. Here are alternatives."
        : hasBudget ? "These guides point to places with free activities. Checking the total trip budget requires live prices."
        : "Here are ideas from official destination guides.";
      record("intent_identified", { intent: "discovery" });
      say("mylz", reply + (month ? " Preferred travel month: " + month + "." : ""), false, undefined, undefined, undefined, false, ideas);
      return;
    }
    if (intent.kind === "stay") {
      discovery.current = null;
      const base = intent.action === "continue" ? stayDraft ?? undefined
        : hotelQuery ? stayIntakeFromQuery(hotelQuery) : undefined;
      if (hotelQuery && intent.action === "refine") {
        if (/\b(?:help|set|choose)\b/i.test(text) && /budget/i.test(text) && travelBudget(text, rate) === undefined) {
          say("mylz", "What’s your nightly budget for all rooms?", false, undefined, undefined, [40, 80, 150].map(amount => ({ label: `Under ${format(amount)}`, prompt: `Show hotels under ${format(amount)} per night` })));
          return;
        }
        const reference = picked.stay?.pricePerNightGBP ?? stays[Math.floor(stays.length / 2)]?.pricePerNightGBP;
        const filters = parseStayFilters(text, stayFilters, rate, reference, hotelQuery);
        if (filters || wantsAirportStay(text)) {
          setFlightDraft(null);
          if (searchIds.hotel && filters) record("filters_applied", filterMetadata(text, "hotel", rate), searchIds.hotel);
          setStayFilters(filters ?? stayFilters);
          setSideView("results");
          setCompareStays([]);
          showStayMatches(stays, hotelQuery, filters ?? stayFilters, wantsAirportStay(text));
          return;
        }
      }
      if (hotelQuery && intent.action === "start" && /^find stays[.!]?$/i.test(text.trim())) {
        setFlightDraft(null);
        setSideView("results");
        showStayMatches(stays, hotelQuery, stayFilters);
        return;
      }
      await advanceStay(text, base, flightQuery, intent.action === "continue" ? undefined : hotelQuery ? stayFilters : {});
      return;
    }
    if (intent.kind === "flight" && intent.action === "refine" && result) {
      const preferences = updateFlightPreferences(flightPreferences.current, text, rate);
      if (JSON.stringify(preferences) === JSON.stringify(flightPreferences.current) && !/show all|clear|reset|\b(?:one|two|three|[123]) more\b/i.test(text)) {
        say("mylz", "You can narrow these flights by stops, time, budget, or airline.", true, undefined, undefined, FLIGHT_CHOICES);
        return;
      }
      if (searchIds.flight) record("filters_applied", filterMetadata(text, "flight", rate), searchIds.flight);
      const previousOffers = flightOrder.options.slice(0, shown).map(option =>
        `${option.airline} · ${option.fromCode}–${option.toCode} · ${fmtShort(option.depDate)} · ${option.depTime}–${option.arrTime} · ${format(option.priceGBP)}`);
      setMessages(items => {
        const last = items.findLast(message => message.role === "mylz" && message.toResults);
        return items.map(message => message === last && message.role === "mylz" ? { ...message, previousOffers } : message);
      });
      flightPreferences.current = preferences;
      const matches = matchingSampleFlights(result.flights, preferences);
      const requestedCount = text.match(/\b(?:show(?: me)?|find|give me) (one|two|three|[123])(?: more)?\b/i);
      if (requestedCount) setShown(Number(requestedCount[1]) || ["", "one", "two", "three"].indexOf(requestedCount[1].toLowerCase()));
      else setShown(3);
      setFlights(matches);
      setCompareFlights([]);
      setReviewOpen(false);
      setSideView("results");
      const reply = matches.length === 1
        ? "One flight matches. " + (preferences.time ? "Try any departure time to see more options." : preferences.stops ? "Allow connections to see more options." : "Try another budget to see more options.")
        : matches.length
        ? `I found ${matches.length} flight ${matches.length === 1 ? "option" : "options"} for the same route and dates.${preferences.sort === "cheapest" ? " Lowest price first." : ""}`
        : "No flights match those preferences. Your route and dates are still set.";
      say("mylz", reply, true, undefined, undefined, matches.length ? FLIGHT_CHOICES : [{ label: "Show all flights", prompt: "Show all flights" }]);
      return;
    }
    if (intent.kind !== "flight" && intent.kind !== "trip") return;

    const continuing = intent.kind === "flight" && intent.action === "continue";
    const amending = intent.kind === "flight" && intent.action === "amend";
    const previous = continuing ? flightDraft ?? undefined : amending && flightQuery ? flightDraftFromQuery(flightQuery) : undefined;
    discovery.current = null;
    const split = intent.kind === "trip" ? splitTripRequest(text, today) : { flight: text, stay: previous?.stayRequest };
    const flightText = split.flight;
    const { draft: intake, question, query } = advanceFlightIntake(flightText, today, previous);
    intake.kind = "flight";
    pendingFlightPreferences.current = updateFlightPreferences(continuing ? pendingFlightPreferences.current : amending ? flightPreferences.current : {}, flightText, rate);
    setStayDraft(null);
    if (question || !query) {
      setFlightDraft(intake);
      if (question) say("mylz", question.text);
      return;
    }

    setFlightDraft(null);
    flightProgress.current = null;
    await search({
      prompt: flightText || "Search flights",
      query: { ...query, kind: "flight" },
      flights: pendingFlightPreferences.current,
      amendment: amending || Boolean(previous?.from && previous?.date && flightQuery),
      recheckFlight: /\b(?:refresh|rerun|search again)\b/i.test(text) ? picked.flight : undefined,
    });
  }, [advanceStay, compareFlights, compareStays, flightDraft, flights, format, hotelQuery, kind, messages, picked, rate, result, say, search, shown, showStayMatches, stayDraft, stayFilters, stays, flightOrder, stayOrder, profile, record, searchIds]);

  // First ask, carried over from the homepage.
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    try {
      const raw = window.sessionStorage.getItem(`mylz-workspace-${id}`);
      if (raw) {
        const saved = JSON.parse(raw);
        if (Array.isArray(saved.messages)) {
          retrySearch.current = saved.retrySearch ?? null;
          discovery.current = saved.discovery ?? null;
          pendingFlightPreferences.current = saved.pendingFlightPreferences ?? {};
          pendingStayPreferences.current = saved.pendingStayPreferences ?? {};
          pendingAirportStay.current = saved.pendingAirportStay === true;
          flightProgress.current = saved.flightProgress ?? null;
          stayProgress.current = saved.stayProgress ?? null;
          setStayDraft(saved.stayDraft ?? null);
          setFlightDraft(saved.flightDraft ?? (saved.tripIntake ? collectFlightIntake(saved.tripIntake.prompt,travelToday()) : null));
          flightPreferences.current = Array.isArray(saved.flightPreferences)
            ? saved.flightPreferences.reduce((preferences: FlightPreferences, text: string) => updateFlightPreferences(preferences, text, rate), {})
            : saved.flightPreferences ?? {};
          const restored: Message[] = saved.messages
            .filter((message: Message, index: number, all: Message[]) =>
              !(message.role === "mylz" && all[index - 1]?.role === "mylz" && all[index - 1]?.text === message.text))
            .map((message: Message, index: number) => ({
              ...message,
              id: index + 1,
              text: message.role === "mylz"
                ? message.text.replace(/\bsampled data\b/gi, "preview results")
                  .replace(/\bsample (\w)/gi, (match, letter: string) => match[0] === "S" ? letter.toUpperCase() : letter)
                : message.text,
            }));
          setMessages(restored); setResult(saved.result ?? null); setFlights(saved.flights ?? []);
          const restoredHotel = saved.hotelDatesVersion === 1 && saved.hotelQuery ? stayQuery(saved.hotelQuery) : null;
          setHotelQuery(restoredHotel);setStays(restoredHotel ? saved.stays ?? makeStays(restoredHotel) : []);
          setStayView(saved.stayView === "map" ? "map" : "list"); setStayFilters(saved.stayFilters ?? {});
          setPicked({...saved.picked,stay:restoredHotel ? saved.picked?.stay : undefined}); setKind(saved.kind === "stays" || saved.kind !== "flights" && saved.result?.query?.kind === "hotel" ? "stays" : "flights"); setTab("chat"); setSideView(saved.sideView === "cart" ? "cart" : "results");
          expiresAt.current = Number(saved.expiresAt) || Date.now();
          setSecondsLeft(Math.max(0, Math.ceil((expiresAt.current - Date.now()) / 1000)));
          nextId.current = restored.length + 1;
          setHydrated(true); return;
        }
      }
    } catch { /* Keep chat usable when storage is unavailable. */ }
    setHydrated(true);
    const seed = readChatSeed(id);
    if (!seed?.prompt) return;
    if (seed.draft) {
      setDraft(seed.prompt);
      window.requestAnimationFrame(() => {
        const input = composerRef.current;
        input?.focus();
        const placeholder = /\[[^\]]+\]/.exec(seed.prompt);
        if (placeholder) input?.setSelectionRange(placeholder.index, placeholder.index + placeholder[0].length);
      });
      return;
    }
    record("message_sent");
    say("user", seed.prompt);
    if (seed.query) {
      if (seed.query.kind === "hotel") setKind("stays");
      void search({ prompt: seed.prompt, query: seed.query.kind === "trip" ? { ...seed.query, kind: "flight" } : seed.query });
    }
    else setQueue(items => [...items, seed.prompt]);
  }, [id, rate, say, search, record]);

  useEffect(() => {
    if (!hydrated) return;
    try { window.sessionStorage.setItem(`mylz-workspace-${id}`, JSON.stringify({flightDraft,flightPreferences:flightPreferences.current,stayDraft,messages,result,flights,picked,tab,hotelQuery,stays,stayView,kind,sideView,stayFilters,hotelDatesVersion:1,flightProgress:flightDraft??flightProgress.current,stayProgress:stayDraft??stayProgress.current,pendingFlightPreferences:pendingFlightPreferences.current,pendingStayPreferences:pendingStayPreferences.current,pendingAirportStay:pendingAirportStay.current,retrySearch:retrySearch.current,discovery:discovery.current,expiresAt:expiresAt.current})); } catch { /* This tab still works without persistence. */ }
  }, [hydrated,id,flightDraft,stayDraft,messages,result,flights,picked,tab,hotelQuery,stays,stayView,kind,sideView,stayFilters]);

  useEffect(()=>{if(flightDraft)flightProgress.current=flightDraft;},[flightDraft]);
  useEffect(()=>{if(stayDraft)stayProgress.current=stayDraft;},[stayDraft]);
  useEffect(()=>{
    if(!compareFlights.length&&!compareStays.length)return;
    const frame=requestAnimationFrame(()=>scrollChatElement(compareRef.current));
    return()=>cancelAnimationFrame(frame);
  },[compareFlights.length,compareStays.length]);

  // A single FIFO processes committed conversation state. Typing and chips share it.
  const processing=useRef(false);
  const [processTick,setProcessTick]=useState(0);
  const handleRef=useRef(handle);
  useLayoutEffect(()=>{handleRef.current=handle;},[handle]);
  useEffect(()=>{
    if(searching||processing.current||!queue.length)return;
    processing.current=true;
    const text=queue[0];
    setQueue(items=>items.slice(1));
    void handleRef.current(text).catch(()=>say('mylz','I couldn’t process that answer. Please try again.')).finally(()=>{
      processing.current=false;setProcessTick(t=>t+1);
    });
  },[queue,searching,processTick,say]);

  useEffect(() => {
    if (!searching) return;
    const t = window.setInterval(() => setStep((s) => Math.min(s + 1, SEARCH_STEPS.length - 1)), 750);
    return () => window.clearInterval(t);
  }, [searching]);

  useEffect(() => {
    if (!result) return;
    const update = () => setSecondsLeft(Math.max(0, Math.ceil((expiresAt.current - Date.now()) / 1000)));
    const t = window.setInterval(update, 1000);
    document.addEventListener("visibilitychange", update);
    return () => { window.clearInterval(t); document.removeEventListener("visibilitychange", update); };
  }, [result]);

  useEffect(() => {
    const transcript = transcriptRef.current;
    if (!transcript || checkout) return;
    const frame=requestAnimationFrame(()=>{
      const latest=transcript.querySelector<HTMLElement>(`[data-message-id="${messages[messages.length-1]?.id}"]`);
      if (reviewOpen) scrollChatElement(reviewRef.current);
      else if (shortlistRef.current && latest?.nextElementSibling === shortlistRef.current) scrollChatElement(shortlistRef.current);
      else if (latest) scrollChatElement(latest);
    });
    const observer=new ResizeObserver(()=>{if(stayDraft||flightDraft)transcript.scrollTop=transcript.scrollHeight;});
    if(transcript.lastElementChild)observer.observe(transcript.lastElementChild);
    return()=>{cancelAnimationFrame(frame);observer.disconnect();};
  }, [messages, searching, stayDraft, flightDraft, checkout]);



  function onSubmit(e:React.FormEvent<HTMLFormElement>){
    e.preventDefault();
    // Read the live form value, including the final character before Enter.
    send(String(new FormData(e.currentTarget).get('message')??composerRef.current?.value??draft), true);
  }
  function send(value:string, clearDraft = false){
    const text=value.trim();
    if(!text)return;
    record('message_sent');
    say('user',text);
    if (clearDraft) setDraft('');
    setSendSequence(sequence=>sequence+1);
    setQueue(items=>[...items,text]);
  }

  function startDraft(prompt: string) {
    setDraft(prompt);
    setTab("chat");
    window.requestAnimationFrame(() => composerRef.current?.focus());
  }

  // Selecting an option keeps the visitor in the workspace.
  function selectFlight(f: Flight, toggle = true) {
    if (!result || Date.now() >= expiresAt.current) {
      say("mylz", "These flights have expired. Refresh the search to choose an option.", false, undefined, undefined, [{ label: "Refresh flights", prompt: "Refresh flight results" }]);
      return;
    }
    if (!toggle && picked.flight?.id === f.id) {
      openTripSummary();
      return;
    }
    const removing = picked.flight?.id === f.id && picked.flight.cabin === f.cabin;
    setPicked(p => ({...p, flight:removing ? undefined : f}));
    setDetails(null);
    setCheckout(null);

    if (!removing) {
      const direct = (option: Flight) => option.stops === 0 && !option.onward?.stops;
      telemetry.option("option_selected", "flight", f.id, direct(f), flights.some(direct) && flights.some(option => !direct(option)));
      setSideView("cart");
      setTab("chat");
    }
    if (!removing) say("mylz", `${f.airline} to ${f.toCity} at ${f.depTime} in ${f.cabin} is selected. ${format(f.priceGBP)} total for ${travellersText(result.query)}.`);
  }

  function openStay(stay: Stay, view: "details" | "rooms", surface: "chat" | "results") {
    const index = visibleStays.findIndex(item => item.id === stay.id);
    if (index < 0) return;
    if (checkout) closeCheckout();
    telemetry.option("result_card_viewed", "hotel", stay.id);
    setFlightDraft(null);
    setReviewOpen(false);
    if (surface === "chat") setStaysShown(count => Math.max(count, index + 1));
    else setStayView("list");
    setStayDetails({ stay, view, surface });
    setTab(surface);
  }

  function selectStay(stay: Stay) {
    openStay(stay, "rooms", "chat");
  }

  function confirmStay(stay: Stay) {
    if (!hotelQuery || !stays.some(option => option.id === stay.id)) return;
    telemetry.option("option_selected", "hotel", stay.id);
    setPicked(current => ({ ...current, stay }));
    setStayDetails(null);
    setSideView("cart");
    setTab("chat");
    setReviewOpen(true);
    say("mylz", stay.name + " added to your trip review. The price is an estimate.");
    requestAnimationFrame(() => scrollChatElement(reviewRef.current));
  }

  function openFlights() {
    if (searching || processing.current || queue.length) return;
    if (checkout) closeCheckout();
    setKind("flights");
    setStayDraft(null);
    setStayDetails(null);
    setReviewOpen(false);
    setTab("chat");
    const intake = flightDraft ?? flightProgress.current;
    if (!intake && result && result.query.kind !== "hotel") {
      say("mylz", "Your flight options are ready. What would you like to refine?", true, undefined, undefined, FLIGHT_CHOICES);
      return;
    }
    const draft = intake ?? collectFlightIntake("", travelToday());
    const question = conversationFlightQuestion(draft);
    if (question) {
      setFlightDraft({ ...draft, awaiting: question.step });
      say("mylz", question.text);
    }
  }

  function openStays() {
    if (searching || processing.current || queue.length) return;
    if (checkout) closeCheckout();
    setKind("stays");
    setFlightDraft(null);
    setReviewOpen(false);
    setTab("chat");
    const previous = stayDraft ?? stayProgress.current;
    if (previous) {
      setStayDraft(previous);
      const question = stayQuestion(previous);
      if (question) say("mylz", question.text, false, undefined, question.step);
      return;
    }
    send("Find stays");
  }

  function submitStayDates(date: string, nights: number) {
    if (!stayDraft) return;
    send(`Check-in ${date}, check-out ${addDays(date, nights)}`);
  }

  function clearFlightFilters() {
    if (!result) return;
    if (searchIds.flight) record("filters_applied", { product: "flight", filters: ["reset"] }, searchIds.flight);
    flightPreferences.current = {};
    setFlights(result.flights);
    setShown(3);
  }

  function showTripOptions() {
    setReviewOpen(false);
    setFlightDraft(null);
    setStayDraft(null);
    setSideView("results");
    setTab("chat");

    requestAnimationFrame(() => scrollChatElement(shortlistRef.current));
  }

  function recordHotelFilter(filter: Filter, budget?: EventMeta["budget"]) {
    if (!searchIds.hotel) return;
    record("filters_applied", {
      product: "hotel", filters: [filter],
      ...(budget ? { budget, budgetScope: "stay_total" } : {}),
    }, searchIds.hotel);
  }

  function clearStayFilters() {
    setStayFilters({});
    recordHotelFilter("reset");
  }

  function openTripSummary() {
    setHistoryOpen(false);
    setStayDetails(null);
    if (checkout) { scrollChatElement(transcriptRef.current?.querySelector("dialog[open]") ?? null); return; }
    setReviewOpen(true);
    setTab("chat");
    requestAnimationFrame(() => {
      reviewRef.current?.querySelector("h3")?.focus({ preventScroll: true });
      scrollChatElement(reviewRef.current);
    });
  }

  function openCheckout() {
    if (!result || (!picked.flight && !picked.stay?.booking) || (picked.stay && !hotelQuery?.returnDate)) return;
    const key = demoTripCheckoutKey(id, picked.flight, result.query, picked.stay, hotelQuery);
    let confirmed = false;
    try {
      const reference = sessionStorage.getItem(key);
      confirmed = Boolean(reference && getDemoTrip(localStorage, reference));
    } catch { /* The checkout can still open and explain any issue on submission. */ }
    if (!confirmed && picked.flight && Date.now() >= expiresAt.current) return;
    if (!confirmed) telemetry.beginBooking(picked.flight ? "flight" : "hotel");
    if (!confirmed) telemetry.bookingStage("guests");
    setCheckout({
      ...picked, flightQuery: picked.flight ? result.query : null,
      hotelQuery, expiresAt: expiresAt.current,
    });
  }

  useEffect(() => {
    if (!hydrated || !result) return;
    const url = new URL(window.location.href);
    if (!url.searchParams.has("checkout")) return;
    url.searchParams.delete("checkout");
    window.history.replaceState(window.history.state, "", url);
    if (picked.flight || picked.stay?.booking) {
      openTripSummary();
      openCheckout();
    }
  }, [hydrated, result, picked]);

  function closeCheckout() {
    setCheckout(null);
    requestAnimationFrame(() => scrollChatElement(reviewRef.current));
    telemetry.endBooking("booking_abandoned", "left");
  }

  function toggleCompareFlight(f: Flight) {
    if (compareFlights.some(item => item.id === f.id)) setCompareFlights(items => items.filter(item => item.id !== f.id));
    else if (compareFlights.length < 3) {
      if (searchIds.flight && compareFlights.length) record("options_compared", { product: "flight", count: compareFlights.length + 1 }, searchIds.flight);
      setCompareFlights(items => [...items, f]);
    }
    else say("mylz", "Compare up to three flights at a time. Remove one to add another.");
  }
  function toggleCompareStay(stay: Stay) {
    if (compareStays.some(item => item.id === stay.id)) setCompareStays(items => items.filter(item => item.id !== stay.id));
    else if (compareStays.length < 3) {
      if (searchIds.hotel && compareStays.length) record("options_compared", { product: "hotel", count: compareStays.length + 1 }, searchIds.hotel);
      setCompareStays(items => [...items, stay]);
    }
    else say("mylz", "Compare up to three stays at a time. Remove one to add another.");
  }

  function continueAsGuest() {
    const wasBooking = login === "book";
    setLogin(null);
    if (login === "entry") return;
    setTab("chat");
    say("mylz", wasBooking ? "Continuing as a guest. Review your trip to continue." : "No problem. Your trip stays open in this tab while you keep looking.");
  }

  useEffect(() => {
    if (!historyOpen) return;
    const chats: {id:string;title:string}[] = [];
    try {
      for (let i=0;i<sessionStorage.length;i++) {
        const key=sessionStorage.key(i);
        if (!key?.startsWith("mylz-workspace-")) continue;
        const saved=JSON.parse(sessionStorage.getItem(key)??"null");
        if (saved?.messages?.length) chats.push({id:key.slice("mylz-workspace-".length),title:saved.result?.title??saved.messages.find((m:Message)=>m.role==="user")?.text??"Your trip"});
      }
    } catch { /* The current conversation remains usable without storage. */ }
    setHistory(chats.reverse());
  }, [historyOpen]);

  // Modal details and drawers keep keyboard focus contained and return it on close.
  useEffect(() => {
    const cartOpen=false;
    if (!login && !historyOpen && !cartOpen) return;
    const previous=document.activeElement as HTMLElement|null;
    const selector=login ? '.sheet[role="dialog"]' : historyOpen ? '.chat-history-drawer' : '.results-pane';
    const dialog=document.querySelector<HTMLElement>(selector);
    const previousOverflow=document.body.style.overflow;
    document.body.style.overflow="hidden";
    const frame=requestAnimationFrame(()=>dialog?.querySelector<HTMLElement>('button, a[href]')?.focus());
    const close=()=>{if(login)setLogin(null);else if(historyOpen)setHistoryOpen(false);else setTab("chat");};
    const onKey=(event:KeyboardEvent)=>{
      if(event.key==="Escape"){event.preventDefault();close();}
      if(event.key!=="Tab"||!dialog)return;
      const items=Array.from(dialog.querySelectorAll<HTMLElement>('button:not([disabled]),a[href],input,select,textarea,summary,[tabindex="0"]')).filter(el=>el.getClientRects().length);
      const first=items[0],last=items[items.length-1];
      if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus();}
      else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus();}
    };
    window.addEventListener("keydown",onKey);
    return()=>{cancelAnimationFrame(frame);window.removeEventListener("keydown",onKey);document.body.style.overflow=previousOverflow;previous?.focus();};
  }, [login,historyOpen,tab,sideView]);

  useEffect(() => {
    if (tab === "results" && result && !searching && window.innerWidth <= 900) {
      resultsRef.current?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth", block: "start" });
    }
  }, [tab, result, searching, sideView]);

  const tripTotal = (picked.flight?.priceGBP ?? 0) + (picked.stay ? picked.stay.pricePerNightGBP * picked.stay.nights : 0);

  const q = result?.query;
  const selectionCount = Number(Boolean(picked.flight)) + Number(Boolean(picked.stay));
  const destCity = q ? cityForPlace(q.to.code)?.city ?? q.to.code : "";
  const tripLabel = q?.onward ? "Multi-city" : q?.tripType === "return" ? "Return" : "One way";
  const clock = `${String(Math.floor(secondsLeft / 60)).padStart(2, "0")}:${String(secondsLeft % 60).padStart(2, "0")}`;
  const expired = secondsLeft === 0;

  useEffect(()=>{setDetails(null);},[flights]);
  useEffect(()=>{setStaysShown(4);},[hotelQuery,stayFilters]);

  const activeHotelQuery = hotelQuery;
  const visibleStays = stayOrder?.options ?? stays;
  const flightBudget = travelBudget(flightPreferences.current.budget ?? "", 1);
  const flightBudgetLabel = flightBudget !== undefined
    ? `Up to ${format(flightBudget)} total for all travellers · ${currency}`
    : null;
  const stayBudgetLabel = stayFilters.maxTotal !== undefined
    ? `Up to ${format(stayFilters.maxTotal)} total for the stay`
    : stayFilters.budgetPerNight !== undefined ? `Up to ${format(stayFilters.budgetPerNight)} per night` : null;

  function renderStay(stay: Stay, position: number, surface: "chat" | "results", query: TripQuery) {
    const expanded = stayDetails?.surface === surface && stayDetails.stay.id === stay.id;
    return <StayCard key={stay.id} optionNumber={position + 1} analyticsSearch={searchIds.hotel}
      stay={stay} query={query} format={format} selected={picked.stay?.id === stay.id}
      view={expanded ? stayDetails.view : undefined} onClose={() => setStayDetails(null)} onBook={confirmStay}
      onDetails={() => openStay(stay, "details", surface)} onRooms={() => openStay(stay, "rooms", surface)}
      onCompare={() => toggleCompareStay(stay)} compared={compareStays.some(item => item.id === stay.id)}/>;
  }

  const renderFlights = (surface: "chat" | "results") => {
    if (!q || !flights.length) return null;
    const minimum = Math.min(...flights.map(f => f.priceGBP));
    return <>
      {flightOrder.options.slice(0, shown).map((f, position) => {
        const key = surface + ":" + f.id;
        const period = departurePeriod(f.depMin);
        const start = !position || departurePeriod(flightOrder.options[position-1].depMin) !== period;
        return <Fragment key={key}>{start && <div className="departure-period">{period}</div>}<FlightOffer flight={f} query={q} index={position} format={format}
          searchId={searchIds.flight} lowest={f.priceGBP === minimum} open={details === key}
          selected={picked.flight?.id === f.id} selectedCabin={picked.flight?.id === f.id ? picked.flight.cabin : undefined} expired={expired} compared={compareFlights.some(item => item.id === f.id)}
          onToggle={() => {
            if (details !== key) telemetry.option("result_card_viewed", "flight", f.id);
            setDetails(current => current === key ? null : key);
          }}
          onCompare={() => toggleCompareFlight(f)} onSelect={fare => selectFlight(fare)} /></Fragment>;
      })}
      {shown < flights.length && <button type="button" className="btn-outline see-all-flights" onClick={()=>setShown(count=>Math.min(count+3,flights.length))}>Show more · {Math.min(3,flights.length-shown)} more flights</button>}
    </>;
  };

  const latestMessage=messages[messages.length-1];
  const renderMessage=(m:Message)=>(
m.role === "user" ? (
                <div key={m.id} className="bubble user" data-message-id={m.id} data-role="user">
                  {m.text}
                </div>
              ) : m.guides ? (
                <div key={m.id} className="ai-block" data-message-id={m.id} data-role="assistant">
                  <div className="bubble ai"><AssistantAvatar/><p>{m.text}</p></div>
                  <div className="ideas">{m.guides.map(guide => <article className="idea" key={guide.code}>
                    <div className="idea-copy">
                      <strong>{guide.city}</strong><small>{guide.feature}. {guide.detail}</small>
                      {guide.why.length > 0 && <small>{guide.why.join(", ")}</small>}
                      <a href={guide.url} target="_blank" rel="noopener noreferrer">{guide.source}</a>
                      {guide.prompt && <button type="button" className="btn-dark sm" onClick={() => send(guide.prompt)}>Plan this trip</button>}
                    </div>
                  </article>)}</div>
                </div>
              ) : m.ideas ? (
                <div key={m.id} className="ai-block" data-message-id={m.id} data-role="assistant">
                  <div className="bubble ai"><AssistantAvatar/><p>{m.text}</p></div>
                  <div className="ideas">
                    {m.ideas.map((idea) => (
                      <article key={idea.code} className="idea">
                        <span className="idea-code" aria-hidden="true">
                          {idea.code}
                          <img src={DESTINATION_PHOTOS[idea.code] ?? HERO_POSTER} alt="" loading="lazy"
                            onError={(event) => { event.currentTarget.hidden = true; }} />
                        </span>
                        <div className="idea-copy">
                          <strong>{idea.city}</strong>
                          <small>{idea.line}</small>
                          <small className="idea-dates"><CalendarIcon size={13} /> {fmtShort(idea.out)} – {fmtShort(idea.back)}</small>
                          <div className="idea-action">
                            <span><b>{format(idea.fromGBP)}</b> return</span>
                            <button type="button" className="btn-dark sm" onClick={() => send(idea.prompt)}>
                              Plan this <FlyIcon />
                            </button>
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>
                </div>
              ) : (
                <div key={m.id} className="bubble ai" data-message-id={m.id} data-role="assistant">
                  <AssistantAvatar/>
                  <p>{m.text}</p>
                  {m.toResults && m.id !== resultsMessageId && m.previousOffers && <details className="previous-offers">
                    <summary>Earlier results · search updated</summary>
                    {m.previousOffers.map((option, index) => <div key={index}>{option}</div>)}
                  </details>}
                  {m.support && <a className="link-btn" href="https://gomylz.com/">Open GoMylz</a>}
                  {m.id === latestMessage?.id && (
                    m.suggestions?.length ? <ReplyChips choices={m.suggestions} onReply={send}/>
                    : flightDraft ? <><FlightContext draft={flightDraft} onEdit={startDraft} onReply={send}/><FlightSuggestions draft={flightDraft} onReply={send}/></>
                    : stayDraft ? <><StaySuggestions draft={stayDraft} format={format} onReply={send}/>{m.stayStep === "dates" && !stayDraft.dateTarget && <details className="stay-optional-calendar"><summary>Use a calendar instead</summary><StayDatesInChat initialDate={stayDraft.date} initialNights={stayDraft.nights} onSubmit={submitStayDates}/></details>}</>
                    : null
                  )}
                </div>
              )
  );
  const resultsMessageId=[...messages].reverse().find(m=>m.role==='mylz'&&m.toResults)?.id;
  const renderResults=()=>searching||flightDraft||stayDraft?null:<>
            {result && !searching && !flightDraft && (kind === "flights" && q?.kind !== "hotel" && q ?
              <div className="trip-strip">
                <details>
                  <summary>
                    <span><strong>{q.from?.code} → {q.to.code}</strong>
                      <small>{fmtShort(q.date)}{q.returnDate && ` – ${fmtShort(q.returnDate)}`} · {travellersText(q)} · {q.cabin}</small>
                    </span>
                    <b>Edit trip <ChevronDown size={15}/></b>
                  </summary>
                  <FlightContext draft={flightDraftFromQuery(q)} onEdit={startDraft} onReply={send}/>
                </details>
                <button type="button" onClick={()=>send("Compare flights")}>Compare{compareFlights.length > 0 && ` (${compareFlights.length})`}</button>
              </div> : kind === "stays" && <div className="commerce-mode-bar" role="group" aria-label="Explore your trip">
                <button type="button" className="link-btn" onClick={()=>startDraft("Change my check-in to ")}>Edit trip details</button>
                <button type="button" className="link-btn" onClick={()=>send("Compare hotels")}>Compare{compareStays.length > 0 && ` (${compareStays.length})`}</button>
              </div>)}
            <div ref={compareRef}>{!flightDraft&&!stayDraft&&<Comparison flights={compareFlights} stays={compareStays} query={hotelQuery} format={format} onFlight={selectFlight} onStay={selectStay} onRemoveFlight={id=>setCompareFlights(items=>items.filter(f=>f.id!==id))} onRemoveStay={id=>setCompareStays(items=>items.filter(s=>s.id!==id))} onClear={()=>{setCompareFlights([]);setCompareStays([]);}}/>}</div>

            {!searching && !flightDraft && !stayDraft && kind==='flights' && result && flights.length > 0 && <div className="conversation-flights" ref={shortlistRef}>
              <div id="saved-flight-results" className="saved-flight-results">
              <div className="conversation-results-heading" data-mylz-search={searchIds.flight} data-mylz-product="flight" data-mylz-count={flights.length}><p>{(() => {
                const options = flightOrder.options.slice(0, shown);
                if (!q || !options.length) return null;
                const best = options.reduce((a,b) => a.priceGBP <= b.priceGBP ? a : b);
                const quickest = options.reduce((a,b) => a.durationMin <= b.durationMin ? a : b);
                const saved = best.durationMin - quickest.durationMin;
                return <><strong>{format(best.priceGBP)}</strong> is the lowest total shown, including taxes. {best.airline} leaves at {best.depTime}.{saved > 0 && <> {quickest.flightNo} saves {saved} min.</>}</>;
              })()}{flightPreferences.current.time && ` · ${flightPreferences.current.time}`}{flightPreferences.current.stops === "direct" && " · Nonstop"}{flightBudgetLabel && <><br />{flightBudgetLabel}</>}</p></div>
              {renderFlights("chat")}
              </div>
            </div>}
            {!searching && !flightDraft && !stayDraft && kind === "stays" && hotelQuery && <div className="conversation-stays" ref={shortlistRef}>
              {stayBudgetLabel && <p className="results-meta">{stayBudgetLabel} · {currency}</p>}
              {visibleStays.length === 0 && <div className="workspace-empty"><h3>No stays match your filters</h3><p>Your dates and room details are saved.</p><button type="button" className="btn-outline sm" onClick={clearStayFilters}>Clear hotel filters</button></div>}
              <div className="conversation-results-heading" data-mylz-search={searchIds.hotel} data-mylz-product="hotel" data-mylz-count={visibleStays.length}><p>{visibleStays.length} stays · {stayCityName(hotelQuery)} · {fmtShort(hotelQuery.date)}–{fmtShort(hotelQuery.returnDate!)} · {hotelQuery.rooms ?? 1} room{hotelQuery.rooms === 1 ? "" : "s"}</p></div>
              {visibleStays.slice(0,staysShown).map((stay, position) => renderStay(stay, position, "chat", hotelQuery))}
              {staysShown < visibleStays.length && <button type="button" className="btn-outline see-all-flights" onClick={()=>setStaysShown(count=>Math.min(count+4,visibleStays.length))}>View More · {Math.min(4,visibleStays.length-staysShown)} more stays</button>}
            </div>}
            {!searching && kind === "flights" && !flightDraft && result && flights.length === 0 && result.query.kind !== "hotel" && <div className="bubble ai"><AssistantAvatar/>No flights match the current filters. {flightBudgetLabel && <span>{flightBudgetLabel}. </span>}<button type="button" className="link-btn" onClick={clearFlightFilters}>Clear filters</button></div>}
  </>;

  return (
    <div className={`${ui.workspace} chat-col`} ref={workspaceRef} data-cart={Boolean(picked.flight || picked.stay)}>
      <header className="chat-app-header">
        <div><button type="button" className="chat-icon-button" aria-label="Open chat history" aria-expanded={historyOpen} onClick={()=>{setTab("chat");setHistoryOpen(true);}}><Menu size={21}/></button><Link href="/" aria-label="Mylz home"><img src={LOGO.src} width={85} height={30} alt="mylz"/></Link></div>
        <div><button type="button" className="chat-new-button" aria-label="Start new chat" onClick={()=>router.push(createChat(""))}><Plus size={17}/><span>New chat</span></button><button type="button" className="chat-icon-button chat-cart-button" aria-label={`Trip summary, ${selectionCount} selected`} aria-expanded={reviewOpen} aria-controls={reviewOpen ? "trip-summary" : undefined} onClick={openTripSummary}><ShoppingBag size={20} aria-hidden="true"/><span aria-hidden="true">{selectionCount}</span></button><button type="button" className="chat-icon-button" aria-label="Account information" title="Account" aria-haspopup="dialog" onClick={()=>{setHistoryOpen(false);setTab("chat");setLogin("entry");}}><UserRound size={20}/></button></div>
      </header>
      {historyOpen && <div className="chat-drawer-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setHistoryOpen(false);}}><aside className="chat-history-drawer" role="dialog" aria-modal="true" aria-label="Chat history"><header><h2>Your conversations</h2><button type="button" className="chat-icon-button" aria-label="Close chat history" onClick={()=>setHistoryOpen(false)}><CloseIcon/></button></header><button type="button" className="btn-dark" onClick={()=>router.push(createChat(""))}><Plus size={16}/>New chat</button><nav aria-label="Previous conversations">{history.length?history.map(chat=><Link key={chat.id} href={`/chat/${chat.id}`} aria-current={chat.id===id?"page":undefined} onClick={()=>setHistoryOpen(false)}><MessageSquare size={16}/><span>{chat.title}</span></Link>):<p>Your conversations in this browser tab will appear here.</p>}</nav></aside></div>}
      {tab==="results" && sideView==="cart" && <button type="button" className="chat-cart-backdrop" aria-label="Close cart" onClick={()=>setTab("chat")}/>}
      <div className="view-tabs" role="tablist" aria-label="Chat or results">
        <button type="button" role="tab" aria-selected={tab === "chat"} onClick={() => setTab("chat")}>
          Chat
        </button>
        <button type="button" role="tab" aria-selected={tab === "results"} onClick={() => { setSideView("results"); setTab("results"); }}>
          {result || searching ? "Results" : "Trip options"}
        </button>
      </div>

      <div className="chat-workspace" data-expanded={tab === "results"} data-view={tab} data-panel={sideView} data-has-trip={Boolean(picked.flight || picked.stay)}>
        <section className="chat-pane" aria-label="Chat">
          <header className="pane-head">
            <div><h1>{result?.title ?? "New trip"}</h1></div>

          </header>

          {messages.length>0&&<div className="conversation-mode-switch" role="group" aria-label="Travel conversation mode"><button type="button" aria-pressed={kind==='flights'} disabled={searching || Boolean(queue.length) || Boolean(checkout)} onClick={openFlights}><FlyIcon/>Flights</button><button type="button" aria-pressed={kind==='stays'} disabled={searching || Boolean(queue.length) || Boolean(checkout)} onClick={openStays}><BedIcon size={15}/>Stays</button></div>}
          <div className="chat-transcript" ref={transcriptRef} role="log" aria-live="polite" aria-relevant="additions">
            {messages.length === 0 && !searching && (
              <div className="chat-welcome"><h2>One conversation.<br/>Your next journey.</h2><p>Tell me where you want to go, when you’d like to leave,<br className="welcome-copy-break"/> or what you have in mind.</p></div>
            )}

            {messages.map(m=><Fragment key={m.id}>{renderMessage(m)}{m.id===resultsMessageId?renderResults():null}</Fragment>)}

            {!searching && messages.length === 0 && !result && <div className="conversation-starters">{TRIP_STARTERS.map(({label,icon,prompt}) => <button type="button" key={label} onClick={() => label==='Flights'?openFlights():label==='Stays'?openStays():label==='Flight + stay'?send('Plan flights and a hotel'):startDraft(prompt)}><img alt="" src={label==="Flights" ? "/images/chat/flight-at-sunset.webp" : label==="Stays" ? DESTINATION_PHOTOS.DPS : label==="Flight + stay" ? DESTINATION_PHOTOS.DXB : DESTINATION_PHOTOS.LIS}/><span>{icon}{label}</span></button>)}</div>}

            {searching && <div className="bubble ai assistant-loading" role="status"><AssistantAvatar/><p>{step >= SEARCH_STEPS.length-1 ? "Almost there…" : "Finding your options…"}</p><span className="chat-search-dots" aria-hidden="true"><i/><i/><i/></span><small>{SEARCH_STEPS[step]}</small></div>}


            {(picked.flight || picked.stay) && !reviewOpen && !stayDraft && !flightDraft && <div className="conversation-trip" aria-label="Your trip summary">
              <div><strong>Your trip</strong><span>{picked.flight && `${picked.flight.fromCode} → ${picked.flight.toCode} · ${format(picked.flight.priceGBP)}`}</span>{picked.stay && <span>{picked.stay.name} · {picked.stay.nights} nights</span>}</div>
              <div>{picked.flight && <button type="button" className="link-btn" onClick={()=>{setPicked(p=>({...p,flight:undefined}));}}>Remove flight</button>}{picked.stay && <button type="button" className="link-btn" onClick={()=>{setPicked(p=>({...p,stay:undefined}));}}>Remove stay</button>}<button type="button" className="btn-dark sm" onClick={openTripSummary}>Review · {format(tripTotal)}</button>{!checkout && <button type="button" className="btn-dark sm" onClick={openCheckout}>Continue to checkout</button>}</div>
            </div>}

            {checkout && <InChatCheckout
        id={id} {...checkout} onClose={closeCheckout}
        savedParty={checkoutParty.current} onPartySaved={party => { checkoutParty.current = party; }}
        onExplore={() => { closeCheckout(); showTripOptions(); }}
        onNewChat={() => { closeCheckout(); router.push(createChat("")); }}
        onPayment={() => telemetry.bookingStage("checkout")}
        onConfirmed={trip => {
          telemetry.endBooking("booking_completed");
          say("mylz", `Your itinerary is saved. Reference ${trip.reference}. You can find the details in My Trips.`);
        }}
      />}

            {reviewOpen && !checkout && <div id="trip-summary" ref={reviewRef}>
              <BookingReview
                flight={picked.flight}
                stay={picked.stay}
                query={result?.query}
                hotelQuery={hotelQuery}
                format={format}
                expired={Boolean(picked.flight) && expired}
                onCheckout={openCheckout}
                onRemoveFlight={() => setPicked(current => ({ ...current, flight: undefined }))}
                onRemoveStay={() => setPicked(current => ({ ...current, stay: undefined }))}
                onRefreshFlight={() => send("Refresh flight results")}
                onRefreshStay={picked.stay ? () => send("Refresh stay results") : undefined}
                onEdit={() => {
                  if (!result) { setReviewOpen(false); composerRef.current?.focus(); return; }
                  showTripOptions();
                }}
              />
            </div>}


          </div>
          <form className="chat-form" onSubmit={onSubmit}>

            <div>
              <label className="sr-only" htmlFor="chat-input">
                Message mylz
              </label>
              <input
                ref={composerRef}
                id="chat-input"
                name="message"
                type="text"
                autoComplete="off"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder={
                  flightDraft ? "Reply with dates or trip details…" :
                  stayDraft
                    ? "Reply here, or use the options above"
                    : searching
                    ? "Type a follow-up — it will queue"
                    : result && q
                      ? `${kind === "stays" ? `Filter stays in ${hotelQuery ? stayCityName(hotelQuery) : destCity}: stars, breakfast, price…` : `Filter flights to ${q.to.code}: direct, times, airlines, price…`}`
                      : "Ask anything about your trip"
                }
              />
              {speech.supported && (
                <button className="mic" type="button" aria-label="Record a message" aria-pressed={speech.listening} onClick={speech.toggle}>
                  <MicIcon />
                </button>
              )}
              <button className="go" type="submit" aria-label="Send" aria-busy={searching || sendFeedback} data-sending={searching || sendFeedback} title={searching ? "Processing your request. You can queue another message." : "Send message"} disabled={!draft.trim()}>
                <span key={sendSequence} className="send-plane" data-launching={sendFeedback} aria-hidden="true"><FlyIcon /></span>
              </button>
            </div>
            <span className="sr-only" role="status">{searching ? "Processing your request" : sendFeedback ? "Message sent" : ""}</span>
          </form>
        </section>

        <section className="results-pane" role={tab==="results"&&sideView==="cart"?"dialog":undefined} aria-modal={tab==="results"&&sideView==="cart"?true:undefined} aria-label={sideView==="cart"?"Trip summary":"Results"} ref={resultsRef} tabIndex={-1}>
          <div className="side-panel-header">{sideView === "cart" && <div className="cart-heading"><h2>Trip summary</h2><p>{`${[picked.flight,picked.stay].filter(Boolean).length} selected item${[picked.flight,picked.stay].filter(Boolean).length === 1 ? "" : "s"}`}</p></div>}<div className="side-panel-nav" role="group" aria-label="Results panel view"><button type="button" aria-pressed={sideView === "results"} onClick={() => setSideView("results")}>All results</button><button type="button" aria-pressed={sideView === "cart"} onClick={() => setSideView("cart")}>Trip summary <span>{[picked.flight,picked.stay].filter(Boolean).length}</span></button></div><button type="button" className="side-panel-close" aria-label="Close side panel" onClick={() => setTab("chat")}><CloseIcon size={16}/></button></div>
          {sideView === "cart" ? (<section className="selection-cart" aria-label="Selected trip items">
        <div className="cart-items">
          {picked.flight && <div className="cart-item"><span className="cart-item-icon"><FlyIcon/></span><div><small>FLIGHT</small><strong>{picked.flight.fromCode} → {picked.flight.toCode}</strong><span>{picked.flight.airline} · {fmtShort(picked.flight.depDate)}</span><span>{picked.flight.depTime}–{picked.flight.arrTime} · {fmtDuration(picked.flight.durationMin)} · {picked.flight.stops ? "1 stop" : "Direct"}</span><span className="cart-item-price">{format(picked.flight.priceGBP)} <small>· {q && travellersText(q)}</small></span></div><button type="button" className="cart-remove" aria-label="Remove flight from trip" onClick={() => setPicked(p=>({...p,flight:undefined}))}><CloseIcon size={15}/></button></div>}
          {picked.stay && <div className="cart-item"><span className="cart-item-icon"><BedIcon size={18}/></span><div><small>STAY</small><strong>{picked.stay.name}</strong><span>{picked.stay.booking ? `${picked.stay.booking.roomName} · ${picked.stay.booking.rateName} · ` : ""}{picked.stay.nights} nights · {hotelQuery ? stayCityName(hotelQuery) : destCity}</span>{hotelQuery && <span>{fmtShort(hotelQuery.date)}–{fmtShort(hotelQuery.returnDate!)} · {travellersText(hotelQuery)}</span>}<span className="cart-item-price">{format(picked.stay.pricePerNightGBP*picked.stay.nights)} <small>· {picked.stay.nights} nights</small></span></div><button type="button" className="cart-remove" aria-label="Remove stay from trip" onClick={() => setPicked(p=>({...p,stay:undefined}))}><CloseIcon size={15}/></button></div>}
        </div>
        {(picked.flight || picked.stay) ? <div className="cart-checkout"><h3>Price summary</h3><dl className="cart-breakdown">{picked.flight && <div><dt>Flights</dt><dd>{format(picked.flight.priceGBP)}</dd></div>}{picked.stay && <div><dt>Stay · {picked.stay.nights} nights</dt><dd>{format(picked.stay.pricePerNightGBP*picked.stay.nights)}</dd></div>}</dl><div className="cart-total" aria-live="polite"><small>Estimated total</small><strong>{format(tripTotal)}</strong></div><button type="button" className="btn-dark" onClick={openTripSummary}>Trip summary <FlyIcon/></button><button type="button" className="cart-continue" onClick={()=>setTab("chat")}>Continue browsing</button></div> : <div className="cart-empty"><p>Select a flight or room to start building your trip.</p><button type="button" className="btn-outline sm" onClick={() => {if(result)setSideView("results");else setTab("chat");}}>Browse results</button></div>}
        {picked.stay?.booking && <p className="cart-local-tax">Estimated {format(picked.stay.booking.cityTaxGBP)} city tax paid at the hotel.</p>}
        {picked.flight && expired && <p className="cart-expired">Refresh flight results to continue.</p>}
      </section>) : <>


          {searching && (
            <div className="results-loading" role="status">
              <header className="pane-head"><small>Results · searching</small><h2>Finding trip options…</h2></header>
              <progress max={SEARCH_STEPS.length} value={step + 1} aria-label="Search progress" />
              {[0, 1, 2].map((item) => <div className="result-skeleton" key={item} aria-hidden="true"><i /><i /></div>)}
            </div>
          )}
          {!searching && !result && (
            <div className="chat-discover">
              <div className="chat-planner-banner">
                <img src="/images/chat/flight-at-sunset.webp" alt="" />
                <div>
                  <h2>Plan your next trip with <em>mylz</em></h2>
                  <p>Find flights, stays, and trip ideas in one conversation.</p>
                </div>
              </div>
              <div className="chat-options-heading">
                <h2>Your trip options</h2>
              </div>
              <div className="chat-starters">
                {TRIP_STARTERS.map(({ label, icon, prompt }) => (
                  <button type="button" key={label} onClick={() => startDraft(prompt)}>
                    <span className="chat-heading-icon" aria-hidden="true">{icon}</span>
                    <strong>{label}</strong>
                  </button>
                ))}
              </div>
              <div className="chat-destination-ideas">
                <h3>Destination ideas</h3>
                <div>
                  {DESTINATION_STARTERS.map(({ code, label, detail, prompt }) => (
                    <button type="button" key={code} onClick={() => startDraft(prompt)}>
                      <img src={DESTINATION_PHOTOS[code] ?? HERO_POSTER} alt="" loading="lazy"
                        onError={(event) => { event.currentTarget.hidden = true; }} />
                      <span className="destination-idea-copy">
                        <span><strong>{label}</strong><small>{detail}</small></span>
                        <span className="destination-idea-action">Plan <FlyIcon /></span>
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
          {!searching && result && q && (
            <>
              <header className="pane-head trip-results-heading">
                <div>

                  <h2>{kind === "flights" ? q.onward ? `Flights via ${q.to.code} to ${q.onward.to.code}` : `Flights to ${q.to.code} · ${tripLabel.toLowerCase()}` : `Stays in ${hotelQuery ? stayCityName(hotelQuery) : destCity}`}</h2>
                </div>
                <img src={DESTINATION_PHOTOS[cityForPlace(q.to.code)?.code ?? ""] ?? HERO_POSTER} alt=""
                  onError={(event) => {
                    if (!event.currentTarget.src.endsWith(HERO_POSTER)) event.currentTarget.src = HERO_POSTER;
                  }}
                />
              </header>

              <div className="kind-tabs" role="tablist" aria-label="Flights or stays">
                <button type="button" role="tab" aria-selected={kind === "flights"} disabled={result.flights.length === 0} onClick={openFlights}>
                  Flights <b>{result.flights.length > 0 ? flights.length : "—"}</b>
                </button>
                <button type="button" role="tab" aria-selected={kind === "stays"} onClick={openStays}>
                  Stays <b>{hotelQuery ? visibleStays.length : "—"}</b>
                </button>
              </div>

              <div className="results-meta"
                data-mylz-search={kind === "flights" ? searchIds.flight : searchIds.hotel}
                data-mylz-product={kind === "flights" ? "flight" : "hotel"}
                data-mylz-count={kind === "flights" ? flights.length : visibleStays.length}>
                <p>
                  {kind === "flights" ? `We found (${flights.length}) flights for your trip.` : hotelQuery ? `Explore ${visibleStays.length} stay${visibleStays.length===1?"":"s"} for your destination.` : "Enter your hotel dates to see stays."}
                  <span>
                    {kind === "flights" ? `${q.cabin} · ${travellersText(q)} · ${tripLabel}` : hotelQuery ? `${travellersText(hotelQuery)} · ${fmtShort(hotelQuery.date)} to ${fmtShort(hotelQuery.returnDate!)}` : "Hotel dates haven’t been selected."}
                  </span>
                </p>
                <small className="expires">{kind === "stays" ? "Stays" : expired ? "Results expired" : `Results · ${clock}`}</small>
              </div>

              {(kind === "flights" ? flightOrder.reasons : stayOrder?.reasons)?.length ? <p className="muted">
                Top option matches {(kind === "flights" ? flightOrder.reasons : stayOrder?.reasons)?.join(", ")}.
              </p> : null}
              <div className="workspace-filters">
                <span>{kind === "flights" ? `${q.cabin} · ${travellersText(q)}` : `Hotels in ${hotelQuery ? stayCityName(hotelQuery) : destCity}`}</span>
                {kind === "flights" && <button type="button" onClick={clearFlightFilters}>Clear filters</button>}
                {expired && kind === "flights" && <button type="button" onClick={() => send("Refresh flight results")}>Refresh results</button>}
              </div>
              {kind === "flights" && flights.length === 0 && <div className="workspace-empty"><h3>No flights match these filters.</h3><p>Try removing a filter to see more options.</p><button type="button" className="btn-outline sm" onClick={clearFlightFilters}>Show all flights</button></div>}

              {kind === "flights" && renderFlights("results")}

              {kind === "stays" && !hotelQuery && <div className="workspace-empty hotel-dates-needed"><h3>When would you like to stay?</h3><p>Tell Mylz your check-in date and checkout date or number of nights. We’ll keep your flight search unchanged.</p><button type="button" className="btn-outline sm" onClick={()=>{openStays();if(window.innerWidth <= 900) setTab("chat");}}>Enter dates in chat</button></div>}
              {kind === "stays" && hotelQuery && <div className="hotel-filter-bar"><button className="btn-outline sm" type="button" aria-expanded={stayFiltersOpen} onClick={()=>setStayFiltersOpen(!stayFiltersOpen)}>Filters {Object.values(stayFilters).filter(Boolean).length || ""}</button>{Object.values(stayFilters).some(Boolean)&&<button type="button" className="link-btn" onClick={clearStayFilters}>Clear filters</button>}</div>}
              {kind === "stays" && hotelQuery && stayFiltersOpen && <div className="hotel-filter-inputs"><label>Stars<select value={stayFilters.stars??""} onChange={e=>{setStayFilters(f=>({...f,stars:Number(e.target.value)||undefined}));recordHotelFilter(e.target.value ? "stars" : "reset");}}><option value="">Any rating</option>{[3,4,5].map(n=><option key={n} value={n}>{n} stars</option>)}</select></label><label>Max stay total ({currency})<input type="number" min="1" value={stayFilters.maxTotal?Math.round(stayFilters.maxTotal*rate):""} onFocus={e=>{budgetBeforeEdit.current=e.currentTarget.value;}} onChange={e=>setStayFilters(f=>({...f,maxTotal:e.target.value?Number(e.target.value)/rate:undefined}))} onBlur={e=>{
                if (e.currentTarget.value === budgetBeforeEdit.current) return;
                const amount = Number(e.currentTarget.value);
                if (!e.currentTarget.value) recordHotelFilter("reset");
                else if (amount > 0) recordHotelFilter("price", budgetBand(amount / rate));
              }}/></label><label><input type="checkbox" checked={stayFilters.breakfast??false} onChange={e=>{setStayFilters(f=>({...f,breakfast:e.target.checked}));recordHotelFilter(e.target.checked ? "breakfast" : "reset");}}/>Breakfast available</label><label><input type="checkbox" checked={stayFilters.freeCancellation??false} onChange={e=>{setStayFilters(f=>({...f,freeCancellation:e.target.checked}));recordHotelFilter(e.target.checked ? "refundable" : "reset");}}/>Free cancellation</label></div>}
              {kind === "stays" && hotelQuery && <div className="stay-view-toolbar"><span>Change location in chat — your flights stay saved.</span><div role="group" aria-label="Hotel view"><button type="button" aria-pressed={stayView === "list"} onClick={() => setStayView("list")}>List</button><button type="button" aria-pressed={stayView === "map"} onClick={() => setStayView("map")}>Map</button></div></div>}
              {kind === "stays" && stayView === "map" && hotelQuery && <StayMap stays={visibleStays} query={hotelQuery} format={format} onSelect={stay=>openStay(stay,"rooms","results")} onDetails={stay=>openStay(stay,"details","results")} selectedId={picked.stay?.id}/>}
              {kind === "stays" && stayView === "list" && activeHotelQuery && visibleStays.map((stay, position) => renderStay(stay, position, "results", activeHotelQuery))}
              {kind === "stays" && hotelQuery && !visibleStays.length && <div className="workspace-empty"><h3>No stays match.</h3><p>Try fewer filters or a higher budget.</p><button type="button" className="btn-outline sm" onClick={clearStayFilters}>Clear hotel filters</button></div>}

            </>
          )}


          </>}
        </section>


      </div>






      {login && (
        <div className="sheet-backdrop" onMouseDown={(e) => e.target === e.currentTarget && setLogin(null)}>
          <div className="sheet login" role="dialog" aria-modal="true" aria-labelledby="login-title">
            <button type="button" className="sheet-close" aria-label="Close" onClick={() => setLogin(null)}>
              <CloseIcon size={18} />
            </button>
            <h2 id="login-title">{login === "book" ? "Your next journey, ready to review." : "Keep your journey close."}</h2>
            <p>{login === "book" ? "Live booking and payment are unavailable in this preview." : "Your trip is kept in this browser tab. Account sign-in is not connected."}</p>
            <p>Account services are not connected in this preview. You can continue planning here.</p>
            <button type="button" className="btn-dark sm guest" onClick={continueAsGuest}>
              Continue as guest
            </button>
            <Link className="btn-outline sm" href="/my-trips">My Trips</Link>
            <AnalyticsConsent enabled={telemetry.enabled} onChange={telemetry.changeConsent}/>
          </div>
        </div>
      )}
    </div>
  );
}