"use client";

import Link from "next/link";
import { TripIntake, type IntakeRequest } from "@/components/conversation/TripIntake";
import { Comparison } from "@/components/conversation/Comparison";
import { BookingReview } from "@/components/conversation/BookingReview";
import { useRouter } from "next/navigation";
import { Menu, ShoppingBag, Plus, MessageSquare, UserRound } from "lucide-react";

import { StayCard, StayDetails } from "@/components/StayExperience";
import { filterStays, parseStayFilters, type StayFilters } from "@/lib/stays";
import { FlightDetailsPopup } from "@/components/FlightDetailsPopup";
import { StayDatesInChat, StayCountInChat } from "@/components/StayDatesInChat";
import { StayMap } from "@/components/StayMap";
import { stayQuery, namedStayCity, stayCityName } from "@/lib/stay-context";
import { collectStayIntake, completedStay, stayQuestion, hasStayDetails, type StayIntake, type StayStep } from "@/lib/stay-intake";
import ui from "./workspace.module.css";
import { useCallback, useEffect, useRef, useState } from "react";
import { useCurrency } from "@/components/CurrencyProvider";
import { BagIcon, BedIcon, CalendarIcon, GridIcon, SparkleIcon, CalendarXIcon, ChevronLeftIcon, ChevronRightIcon, CloseIcon, FlyIcon, MicIcon, SuitcaseIcon, SwapIcon } from "@/components/Icons";
import { useSpeech } from "@/components/useSpeech";
import { DESTINATION_PHOTOS, HERO_POSTER, LOGO } from "@/lib/assets";
import { cityForPlace } from "@/lib/airports";
import { nightsBetween, fmtDuration, fmtLong, fmtShort, toISO, addDays } from "@/lib/dates";
import { applyFollowUp, makeStays, type Flight, type Idea, type SearchResult, type Stay, type TripQuery, travellersText, parsePrompt, buildSentence } from "@/lib/demo";
import { createChat, readChatSeed } from "@/lib/startChat";

type Found = Extract<SearchResult, { ok: true }>;
type Message =
  | { id: number; role: "user"; text: string }
  | { id: number; role: "mylz"; text: string; toResults?: boolean; ideas?: Idea[]; stayStep?: StayStep };

const SEARCH_STEPS = [
  "Finding sample fares and stays",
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


export function ChatClient({ id }: { id: string }) {
  const { format, rate, home } = useCurrency();
  const [hydrated, setHydrated] = useState(false);
  const pendingHotel = useRef<string | null>(null);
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
  const [stayDetails, setStayDetails] = useState<{stay:Stay;view:"details"|"rooms"} | null>(null);
  const [stays, setStays] = useState<Stay[]>([]);
  const [stayView, setStayView] = useState<"list" | "map">("list");
  const [kind, setKind] = useState<"flights" | "stays">("flights");
  const [shown, setShown] = useState(4);
  const [flightsExpanded, setFlightsExpanded] = useState(true);
  useEffect(() => { setFlightsExpanded(kind === "flights"); }, [kind]);
  const [staysShown, setStaysShown] = useState(4);
  const [details, setDetails] = useState<Flight | null>(null);
  const [picked, setPicked] = useState<{ flight?: Flight; stay?: Stay }>({});
  const [tripIntake, setTripIntake] = useState<IntakeRequest | null>(null);
  const [compareFlights, setCompareFlights] = useState<Flight[]>([]);
  const [compareStays, setCompareStays] = useState<Stay[]>([]);
  const [reviewOpen, setReviewOpen] = useState(false);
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

  const say = useCallback((role: Message["role"], text: string, toResults = false, ideas?: Idea[], stayStep?: StayStep) => {
    setMessages((m) => [...m, { id: nextId.current++, role, text, ...(role === "mylz" ? { toResults, ideas, stayStep } : {}) } as Message]);
  }, []);

  /** A new search: from the homepage, or a follow-up that names a new trip. */
  const search = useCallback(
    async (prompt: string, query: TripQuery | null) => {
      if (!query && /\b(hotels?|stays?|rooms?|hostels?|apartments?)\b/i.test(prompt) && !/\b(flights?|fly|flying)\b/i.test(prompt)) {
        const intake=collectStayIntake(prompt,toISO(new Date()));
        const question=stayQuestion(intake);
        setKind("stays");
        if(question){setStayDraft(intake);pendingHotel.current=prompt;say("mylz",question.text,false,undefined,question.step);return;}
        query=completedStay(intake);setStayDraft(null);pendingHotel.current=null;
      }

      if (!query) {
        const seed = parsePrompt(prompt, toISO(new Date()), home);
        if (seed && seed.kind !== "hotel") {
          const originMissing = !/\bfrom\s+\S+/i.test(prompt);
          const datesMissing = !/\b\d{1,2}(?:st|nd|rd|th)?\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b|\btomorrow\b/i.test(prompt);
          const travellersMissing = !/\b(?:[1-9]|one|two|three|four|five|six|seven|eight|nine)\s+(?:adults?|people|persons?|travellers?|travelers?|of us)|\bcouple\b|my (?:partner|wife|husband)/i.test(prompt);
          if (originMissing || datesMissing || travellersMissing || seed.date < toISO(new Date())) {
            setTripIntake({prompt,seed,originMissing,datesMissing,travellersMissing});
            say("mylz", "Let’s confirm the essentials so I can tailor your options.");
            return;
          }
        }
      }
      setTripIntake(null);
      setReviewOpen(false);
      setSearching(true);
      setStep(0);
      try {
        const res = await fetch("/api/plan", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ prompt, query, today: toISO(new Date()), origin: home, rate }),
        });
        const data = (await res.json()) as SearchResult;
        if (!data.ok) {
          // No destination yet: priced ideas, each with a "Plan this" button.
          say("mylz", data.reply, false, data.ideas);
          return;
        }
        setCompareFlights([]); setCompareStays([]);
        setResult(data);
        setSideView("results");
        setFlights(data.flights);
        const hotels = stayQuery(data.query.kind === "trip" ? {...data.query,kind:"hotel",to:data.query.onward?.to??data.query.to,date:data.query.onward?.date??data.query.date} : data.query);
        setHotelQuery(hotels);
        setStays(hotels ? makeStays(hotels) : []);
        setStayFilters(parseStayFilters(prompt,{},rate) ?? {});
        setShown(4);
        setPicked(p => ({
          flight: data.query.kind === "hotel" ? p.flight : p.flight?.depDate === data.query.date ? data.flights.find(f => f.id === p.flight?.id && f.fromCode === p.flight.fromCode && f.toCode === p.flight.toCode) : undefined,
          stay: hotels && hotelQuery && hotels.to.cityCode === hotelQuery.to.cityCode && hotels.date === hotelQuery.date && hotels.returnDate === hotelQuery.returnDate && hotels.adults === hotelQuery.adults && hotels.children === hotelQuery.children ? p.stay : undefined,
        }));
        expiresAt.current = Date.now() + HOLD_SECONDS * 1000;
        setSecondsLeft(HOLD_SECONDS);
        const hasFlights = data.flights.length > 0;
        setKind(hasFlights || data.query.kind === "flight" ? "flights" : "stays");
        const parts = [];
        if (hasFlights) parts.push(`${data.flights.length} flight options to ${data.query.onward?.to.code ?? data.query.to.code}`);
        if (hotels) parts.push(`${makeStays(hotels).length} stays`);
        say("mylz", parts.length ? `${parts.join(" and ")} found. Compare the shortlist below, or see all options.` : "No options match these dates. Try a later onward departure.", true);
        // Keep results in the conversation until the visitor chooses See all.

      } catch {
        say("mylz", "Something went wrong with that search. Please try again.");
      } finally {
        setSearching(false);
      }
    },
    [home, rate, say, hotelQuery],
  );

  const advanceStay=useCallback(async (intake:StayIntake)=>{
    const question=stayQuestion(intake);
    setKind("stays");setSideView("results");
    if(question){setStayDraft(intake);pendingHotel.current="stay";say("mylz",question.text,false,undefined,question.step);return;}
    const query=completedStay(intake)!;
    setStayDraft(null);pendingHotel.current=null;
    if(!result){await search(`Hotels in ${stayCityName(query)}`,query);return;}
    setCompareStays([]);setHotelQuery(query);setStays(makeStays(query));setStayFilters({});setPicked(p=>({...p,stay:undefined}));
    say("mylz",`Here are stays in ${stayCityName(query)} for ${fmtShort(query.date)}–${fmtShort(query.returnDate!)} · ${query.adults} guest${query.adults===1?"":"s"} · ${query.rooms} room${query.rooms===1?"":"s"}.`,true);
  },[result,search,say]);

  /** One message from the visitor: filter the current results, or run a new search. */
  const handle = useCallback(
    async (text: string) => {
      say("user", text);
      if (tripIntake) {
        setTripIntake(null);
        await search(`${tripIntake.prompt} ${text}`, null);
        return;
      }
      if (stayDraft) {
        await advanceStay(collectStayIntake(text,toISO(new Date()),stayDraft));return;
      }
      if (result && hotelQuery && (kind === "stays" || /\b(hotels?|stays?)\b/i.test(text))) {
        const filters = parseStayFilters(text,stayFilters,rate);
        if (filters !== null && !namedStayCity(text) && !hasStayDetails(text)) {
          setStayFilters(filters); setKind("stays");setSideView("results");
          const count=filterStays(stays,hotelQuery,filters).length;
          say("mylz", count ? `${count} stay${count===1?"":"s"} match${count===1?"es":""} your filters in ${stayCityName(hotelQuery)}.` : "No sample stays match those filters. Clear a filter or increase your budget.",true);
          return;
        }
      }
      if (result && (/\b(hotels?|stays?|accommodation)\b/i.test(text) || (kind === "stays" && (namedStayCity(text) || hasStayDetails(text) || /\b(change|location|nights?)\b/i.test(text))))) {
        const previous:StayIntake=hotelQuery?{to:hotelQuery.to,date:hotelQuery.date,end:hotelQuery.returnDate,nights:nightsBetween(hotelQuery.date,hotelQuery.returnDate!),adults:hotelQuery.adults,children:hotelQuery.children,rooms:hotelQuery.rooms}:{};
        await advanceStay(collectStayIntake(text,toISO(new Date()),previous,result.query));
        return;
      }
      if (result && flights.length > 0) {
        const out = applyFollowUp(text, result.flights, flights, rate);
        if (out.handled) {
          setFlights(out.flights);
          setShown(4);
          setKind("flights");
          setSideView("results");
          say("mylz", out.reply, true);
          return;
        }
        // Not a filter: treat it as a new ask (a trip, or an open question that gets priced ideas).
      }
      await search(text, null);
    },
    [flights, rate, result, say, search, hotelQuery, kind, stayFilters, stays, stayDraft, advanceStay, tripIntake],
  );

  // First ask, carried over from the homepage.
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    try {
      const raw = window.sessionStorage.getItem(`mylz-workspace-${id}`);
      if (raw) {
        const saved = JSON.parse(raw);
        if (Array.isArray(saved.messages)) {
          pendingHotel.current=typeof saved.pendingHotel === "string" ? saved.pendingHotel : null;
          setStayDraft(saved.stayDraft ?? null);
          setTripIntake(saved.tripIntake ?? null);
          setMessages(saved.messages); setResult(saved.result ?? null); setFlights(saved.flights ?? []);
          const restoredHotel = saved.hotelDatesVersion === 1 && saved.hotelQuery ? stayQuery(saved.hotelQuery) : null;
          setHotelQuery(restoredHotel);setStays(restoredHotel ? saved.stays ?? makeStays(restoredHotel) : []);
          setStayView(saved.stayView === "map" ? "map" : "list"); setStayFilters(saved.stayFilters ?? {});
          setPicked({...saved.picked,stay:restoredHotel ? saved.picked?.stay : undefined}); setKind(saved.kind === "stays" || saved.result?.query?.kind === "hotel" ? "stays" : "flights"); setTab("chat"); setSideView(saved.sideView === "cart" ? "cart" : "results");
          expiresAt.current = Number(saved.expiresAt) || Date.now();
          setSecondsLeft(Math.max(0, Math.floor((expiresAt.current - Date.now()) / 1000)));
          nextId.current = Math.max(0, ...saved.messages.map((m: Message) => m.id)) + 1;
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
    say("user", seed.prompt);
    void search(seed.prompt, seed.query);
  }, [id, say, search]);

  useEffect(() => {
    if (!hydrated) return;
    try { window.sessionStorage.setItem(`mylz-workspace-${id}`, JSON.stringify({tripIntake,stayDraft,messages,result,flights,picked,tab,hotelQuery,stays,stayView,kind,sideView,stayFilters,hotelDatesVersion:1,pendingHotel:pendingHotel.current,expiresAt:expiresAt.current})); } catch { /* This tab still works without persistence. */ }
  }, [hydrated,id,tripIntake,stayDraft,messages,result,flights,picked,tab,hotelQuery,stays,stayView,kind,sideView,stayFilters]);

  // Messages typed during a search wait their turn.
  useEffect(() => {
    if (searching || queue.length === 0) return;
    const [next, ...rest] = queue;
    setQueue(rest);
    void handle(next);
  }, [handle, queue, searching]);

  useEffect(() => {
    if (!searching) return;
    const t = window.setInterval(() => setStep((s) => Math.min(s + 1, SEARCH_STEPS.length - 1)), 750);
    return () => window.clearInterval(t);
  }, [searching]);

  useEffect(() => {
    if (!result) return;
    const t = window.setInterval(() => setSecondsLeft((s) => Math.max(0, s - 1)), 1000);
    return () => window.clearInterval(t);
  }, [result]);

  useEffect(() => {
    const transcript = transcriptRef.current;
    if (transcript) transcript.scrollTop = transcript.scrollHeight;
  }, [messages, searching]);

  useEffect(() => {
    if (searching || !result || !shortlistRef.current || !transcriptRef.current) return;
    const frame = requestAnimationFrame(() => {
      const panel = transcriptRef.current, shortlist = shortlistRef.current;
      if (!panel || !shortlist) return;
      panel.scrollTo({top:panel.scrollTop + shortlist.getBoundingClientRect().top - panel.getBoundingClientRect().top - 16, behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth"});
    });
    return () => cancelAnimationFrame(frame);
  }, [result, flights, searching]);

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;
    setSendFeedback(true);
    setSendSequence(value => value + 1);
    setDraft("");
    if (searching) setQueue((q) => [...q, text]);
    else void handle(text);
  }

  function send(text: string) {
    if (searching) setQueue((q) => [...q, text]);
    else void handle(text);
  }

  function startDraft(prompt: string) {
    setDraft(prompt);
    setTab("chat");
    window.requestAnimationFrame(() => composerRef.current?.focus());
  }

  // Selecting an option keeps the visitor in the workspace.
  function selectFlight(f: Flight) {
    if (!result || secondsLeft <= 0) return;
    setPicked(p => ({...p, flight:p.flight?.id === f.id ? undefined : f}));
    setDetails(null);

    if (picked.flight?.id !== f.id) {setSideView("cart");setTab("chat");}
    if (picked.flight?.id !== f.id) say("mylz", `${f.airline} to ${f.toCity} added to your trip. Explore stays or review your trip when you’re ready.`);
  }

  function selectStay(stay: Stay) { setStayDetails({stay,view:"rooms"}); }
  function confirmStay(stay: Stay) {
    setPicked(p => ({...p,stay}));setStayDetails(null);setSideView("cart");setTab("chat");
    say("mylz",`${stay.name} added to your trip for ${stay.nights} nights. You can keep comparing or review your trip below.`);
  }

  function openStays() {
    setKind("stays");setSideView("results");
    if(!hotelQuery && result && !stayDraft){
      void advanceStay(collectStayIntake("",toISO(new Date()),result.query.returnDate?{to:result.query.to,date:result.query.date,end:result.query.returnDate,nights:nightsBetween(result.query.date,result.query.returnDate),adults:result.query.adults,children:result.query.children,rooms:result.query.rooms}: {},result.query));
    }
    setTab("chat");
  }

  function submitStayDates(date:string,nights:number){
    if(!stayDraft)return;
    const end=addDays(date,nights);
    say("user",`Check-in ${fmtShort(date)} · Check-out ${fmtShort(end)} · ${nights} night${nights===1?"":"s"}`);
    void advanceStay({...stayDraft,date,end,nights});
  }
  function submitStayCount(kind:"guests"|"rooms",count:number){
    if(!stayDraft)return;
    say("user",`${count} ${kind==='rooms'?(count===1?'room':'rooms'):(count===1?'guest':'guests')}`);
    void advanceStay({...stayDraft,[kind==='guests'?'adults':'rooms']:count});
  }

  function goToCheckout() {
    if (!result || (!picked.flight && !picked.stay)) return;
    if(picked.stay && !hotelQuery){openStays();return;}
    if (picked.flight && secondsLeft <= 0) { say("mylz", "Refresh your flight results before checkout."); return; }
    setReviewOpen(true);
    setTab("chat");
    requestAnimationFrame(() => reviewRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }

  function toggleCompareFlight(f: Flight) {
    if (compareFlights.some(item => item.id === f.id)) setCompareFlights(items => items.filter(item => item.id !== f.id));
    else if (compareFlights.length < 3) setCompareFlights(items => [...items, f]);
    else say("mylz", "Compare up to three flights at a time. Remove one to add another.");
  }
  function toggleCompareStay(stay: Stay) {
    if (compareStays.some(item => item.id === stay.id)) setCompareStays(items => items.filter(item => item.id !== stay.id));
    else if (compareStays.length < 3) setCompareStays(items => [...items, stay]);
    else say("mylz", "Compare up to three stays at a time. Remove one to add another.");
  }

  function continueAsGuest() {
    const wasBooking = login === "book";
    setLogin(null);
    if (login === "entry") return;
    setTab("chat");
    say("mylz", wasBooking ? "Continuing as a guest. Demo: checkout is not connected, so the booking stops here." : "No problem. Your trip stays open in this tab while you keep looking.");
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
    if (stayDetails || (!login && !details && !historyOpen && !cartOpen)) return;
    const previous=document.activeElement as HTMLElement|null;
    const selector=details ? '[data-flight-dialog]' : login ? '.sheet[role="dialog"]' : historyOpen ? '.chat-history-drawer' : '.results-pane';
    const dialog=workspaceRef.current?.querySelector<HTMLElement>(selector);
    const previousOverflow=document.body.style.overflow;
    document.body.style.overflow="hidden";
    const frame=requestAnimationFrame(()=>dialog?.querySelector<HTMLElement>('button, a[href]')?.focus());
    const close=()=>{if(details)setDetails(null);else if(login)setLogin(null);else if(historyOpen)setHistoryOpen(false);else setTab("chat");};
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
  }, [login,details,historyOpen,tab,sideView,stayDetails]);

  useEffect(() => {
    if (tab === "results" && result && !searching && window.innerWidth <= 900) {
      resultsRef.current?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth", block: "start" });
    }
  }, [tab, result, searching, sideView]);

  const tripTotal = (picked.flight?.priceGBP ?? 0) + (picked.stay ? picked.stay.pricePerNightGBP * picked.stay.nights : 0);

  const q = result?.query;
  const destCity = q ? cityForPlace(q.to.code)?.city ?? q.to.code : "";
  const tripLabel = q?.onward ? "Multi-city" : q?.tripType === "return" ? "Return" : "One way";
  const clock = `${String(Math.floor(secondsLeft / 60)).padStart(2, "0")}:${String(secondsLeft % 60).padStart(2, "0")}`;
  const expired = secondsLeft === 0;
  const baseSuggestions = stayDraft ? [] : kind === "stays" && stays.length
    ? [`Show hotels under ${format(stays[Math.min(3,stays.length-1)].pricePerNightGBP*stays[0].nights)} total`, "Show me 5-star hotels only", "Show hotels with free cancellation", "Clear hotel filters"]
    : picked.flight || picked.stay
    ? ["Show all", "Direct flights only"]
    : result && flights.length > 0
    ? ["Evening departures", `Show me flights under ${format(Math.ceil((flights[Math.min(5, flights.length - 1)].priceGBP * 1.2) / 5) * 5)}`, "Direct flights only", "Show all"]
    : [];
  const suggestions = kind === "flights" && flights.length > 0 && !stayDraft
    ? [...baseSuggestions, `Find stays in ${q?.onward ? cityForPlace(q.onward.to.code)?.city ?? q.onward.to.label : destCity}`]
    : baseSuggestions;

  useEffect(()=>{setShown(4);},[flights]);
  useEffect(()=>{setStaysShown(4);},[hotelQuery,stayFilters]);

  const activeHotelQuery = hotelQuery;
  const visibleStays = activeHotelQuery ? filterStays(stays,activeHotelQuery,stayFilters) : stays;

  return (
    <div className={`${ui.workspace} chat-col`} ref={workspaceRef} data-cart={Boolean(picked.flight || picked.stay)}>
      <header className="chat-app-header">
        <div><button type="button" className="chat-icon-button" aria-label="Open chat history" aria-expanded={historyOpen} onClick={()=>{setTab("chat");setHistoryOpen(true);}}><Menu size={21}/></button><Link href="/" aria-label="Mylz home"><img src={LOGO.src} width={85} height={30} alt="mylz"/></Link></div>
        <div><button type="button" className="chat-new-button" aria-label="Start new chat" onClick={()=>router.push(createChat(""))}><Plus size={17}/><span>New chat</span></button><button type="button" className="chat-icon-button chat-cart-button" aria-label={`Review trip, ${[picked.flight,picked.stay].filter(Boolean).length} selections`} aria-expanded={reviewOpen} onClick={()=>{setHistoryOpen(false);goToCheckout();}}><ShoppingBag size={20}/><span aria-live="polite">{[picked.flight,picked.stay].filter(Boolean).length}</span></button><button type="button" className="chat-icon-button" aria-label="Profile and sign in" title="Profile" aria-haspopup="dialog" onClick={()=>{setHistoryOpen(false);setTab("chat");setLogin("entry");}}><UserRound size={20}/></button></div>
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

          <div className="commerce-demo-notice" role="note"><strong>Interactive preview</strong><span>Sample inventory and prices · no live reservations or payments</span></div>
          <div className="chat-transcript" ref={transcriptRef} role="log" aria-live="polite" aria-relevant="additions">
            {messages.length === 0 && !searching && (
              <div className="chat-welcome"><h2>One conversation.<br/>Your next journey.</h2><p>Tell me where you want to go, when you’d like to leave,<br className="welcome-copy-break"/> or what you have in mind.</p></div>
            )}

            {messages.map((m) =>
              m.role === "user" ? (
                <div key={m.id} className="bubble user">
                  {m.text}
                </div>
              ) : m.ideas ? (
                <div key={m.id} className="ai-block">
                  <div className="bubble ai"><span className="assistant-signature"><SparkleIcon size={14}/> Mylz</span><p>{m.text}</p></div>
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
                <div key={m.id} className="bubble ai">
                  <span className="assistant-signature"><SparkleIcon size={14}/> Mylz</span>
                  <p>{m.text}</p>
                  {stayDraft && m.id === [...messages].reverse().find(item=>item.role==='mylz' && item.stayStep)?.id && m.stayStep==='dates' && <StayDatesInChat initialDate={stayDraft.date} initialNights={stayDraft.nights} onSubmit={submitStayDates}/>}
                  {stayDraft && m.id === [...messages].reverse().find(item=>item.role==='mylz' && item.stayStep)?.id && (m.stayStep==='guests'||m.stayStep==='rooms') && <StayCountInChat key={m.id} kind={m.stayStep} onSubmit={count=>submitStayCount(m.stayStep==='rooms'?'rooms':'guests',count)}/>}
                </div>
              ),
            )}

            {tripIntake && <TripIntake key={tripIntake.prompt} request={tripIntake} onCancel={()=>setTripIntake(null)} onSubmit={query=>{say("user",buildSentence(query));void search(tripIntake.prompt,query);}}/>}
            {result && !searching && <div className="commerce-mode-bar" role="group" aria-label="Explore your trip"><button type="button" className="btn-outline sm" aria-pressed={kind==='flights'} onClick={()=>setKind('flights')}>Flights</button><button type="button" className="btn-outline sm" aria-pressed={kind==='stays'} onClick={openStays}>Stays</button><button type="button" className="link-btn" onClick={()=>setTripIntake({prompt:buildSentence(result.query),seed:result.query,originMissing:false,datesMissing:false,travellersMissing:false})}>Edit trip details</button><button type="button" className="link-btn" onClick={()=>compareRef.current?.scrollIntoView({behavior:'smooth',block:'start'})}>Compare ({compareFlights.length + compareStays.length})</button></div>}
            <div ref={compareRef}><Comparison flights={compareFlights} stays={compareStays} query={hotelQuery} format={format} onFlight={selectFlight} onStay={selectStay} onRemoveFlight={id=>setCompareFlights(items=>items.filter(f=>f.id!==id))} onRemoveStay={id=>setCompareStays(items=>items.filter(s=>s.id!==id))} onClear={()=>{setCompareFlights([]);setCompareStays([]);}}/></div>

            {!searching && result && flights.length > 0 && <div className="conversation-flights" ref={shortlistRef}>
              <button type="button" className="flight-results-toggle" aria-expanded={flightsExpanded} aria-controls="saved-flight-results" onClick={()=>setFlightsExpanded(value=>!value)}><span><strong>Flights{q ? ` · ${q.from?.code ?? ""} → ${q.to.code}` : ""}</strong><small>{flights.length} options · {q && fmtShort(q.date)} · {q && travellersText(q)}</small></span><span>{flightsExpanded?"Minimize":"Maximize"}{flightsExpanded?<ChevronLeftIcon/>:<ChevronRightIcon/>}</span></button>
              <div id="saved-flight-results" className="saved-flight-results" hidden={!flightsExpanded}>
              <div className="conversation-results-heading"><p>Sample prices include taxes</p></div>
              {flights.slice(0,shown).map((f) => <article key={f.id} className="inline-flight compact-flight">
                <div className="compact-flight-head"><div><span className="airline-monogram">{f.flightNo.slice(0,2)}</span><strong>{f.airline}</strong><small>{f.cabin}</small></div><div><strong>{format(f.priceGBP)}</strong><small>Trip total</small></div></div>
                <div className="compact-flight-route"><div><strong>{f.depTime}</strong><span>{f.fromCode}</span></div><span>{fmtDuration(f.durationMin)} · {f.stops ? "1 stop" : "Direct"}</span><div><strong>{f.arrTime}</strong><span>{f.toCode}{f.arrDate!==f.depDate?" +1":""}</span></div></div>
                <div className="compact-flight-foot"><small>{fmtShort(f.depDate)} · {q && travellersText(q)}</small><div><button type="button" className="link-btn" aria-pressed={compareFlights.some(item=>item.id===f.id)} onClick={()=>toggleCompareFlight(f)}>{compareFlights.some(item=>item.id===f.id)?"Remove comparison":"Compare"}</button><button className="btn-dark sm" type="button" disabled={expired} onClick={()=>selectFlight(f)}>{expired?"Expired":picked.flight?.id===f.id?"Selected · remove":"Select flight"}</button></div></div>
                <details className="commerce-flight-details"><summary>View Details</summary><p>{f.flightNo} · {f.cabin} · {f.carryOn} cabin bag(s) · {f.checked} checked bag(s)</p><p>{f.refundable?'Refundable sample fare':'Non-refundable sample fare'} · {f.changeFeeGBP===null?'Changes not allowed':`Change fee ${format(f.changeFeeGBP)} plus fare difference`}</p>{q?.returnDate&&<p>Return {fmtShort(q.returnDate)} included in sample fare.</p>}<small>Sample carrier and fare; baggage and conditions require live supplier validation.</small></details>
              </article>)}
              {shown < flights.length && <button type="button" className="btn-outline see-all-flights" onClick={()=>setShown(count=>Math.min(count+4,flights.length))}>View More · {Math.min(4,flights.length-shown)} more flights</button>}

              </div>
            </div>}
            {!searching && !stayDraft && kind === "stays" && hotelQuery && <div className="conversation-stays">
              <div className="conversation-results-heading"><p>{visibleStays.length} sample stays · {stayCityName(hotelQuery)} · {fmtShort(hotelQuery.date)}–{fmtShort(hotelQuery.returnDate!)} · {hotelQuery.rooms ?? 1} room{hotelQuery.rooms === 1 ? "" : "s"}</p></div>
              {visibleStays.slice(0,staysShown).map(stay=><div key={stay.id} className="commerce-stay-option"><StayCard stay={stay} query={hotelQuery} format={format} onRooms={()=>selectStay(stay)} onDetails={()=>setStayDetails({stay,view:"details"})} selected={picked.stay?.id===stay.id}/><button type="button" className="link-btn" aria-pressed={compareStays.some(item=>item.id===stay.id)} onClick={()=>toggleCompareStay(stay)}>{compareStays.some(item=>item.id===stay.id)?"Remove comparison":"Compare stay"}</button></div>)}
              {staysShown < visibleStays.length && <button type="button" className="btn-outline see-all-flights" onClick={()=>setStaysShown(count=>Math.min(count+4,visibleStays.length))}>View More · {Math.min(4,visibleStays.length-staysShown)} more stays</button>}
            </div>}
            {!searching && result && flights.length === 0 && result.query.kind !== "hotel" && <div className="bubble ai">No flights match the current filters. <button type="button" className="link-btn" onClick={() => setFlights(result.flights)}>Clear filters</button></div>}
            {!searching && messages.length === 0 && !result && <div className="conversation-starters">{TRIP_STARTERS.map(({label,icon,prompt}) => <button type="button" key={label} onClick={() => startDraft(prompt)}>{icon}{label}</button>)}</div>}

            {searching && <div className="chat-search-status" role="status"><span className="chat-search-dots" aria-hidden="true"><i/><i/><i/></span><div><strong>{step >= SEARCH_STEPS.length-1 ? "Almost there…" : "Finding your options…"}</strong><small>{SEARCH_STEPS[step]}</small></div></div>}

            {queue.map((text, i) => (
              <div key={`${i}-${text}`} className="bubble user is-queued">
                {text}
              </div>
            ))}

            {(picked.flight || picked.stay) && <div className="conversation-trip" aria-label="Your trip summary">
              <div><strong>Your trip</strong><span>{picked.flight && `${picked.flight.fromCode} → ${picked.flight.toCode} · ${format(picked.flight.priceGBP)}`}</span>{picked.stay && <span>{picked.stay.name} · {picked.stay.nights} nights</span>}</div>
              <div>{picked.flight && <button type="button" className="link-btn" onClick={()=>{setPicked(p=>({...p,flight:undefined}));}}>Remove flight</button>}{picked.stay && <button type="button" className="link-btn" onClick={()=>{setPicked(p=>({...p,stay:undefined}));}}>Remove stay</button>}{picked.flight && <button type="button" className="btn-outline sm" onClick={openStays}>Explore stays <BedIcon size={15}/></button>}<button type="button" className="btn-dark sm" disabled={Boolean(picked.flight)&&expired} onClick={goToCheckout}>Review trip · {format(tripTotal)}</button></div>
            </div>}

            {result && <div ref={reviewRef} hidden={!reviewOpen || (!picked.flight && !picked.stay)}><BookingReview flight={picked.flight} stay={picked.stay} query={result.query} hotelQuery={hotelQuery} format={format} expired={Boolean(picked.flight)&&expired} onEdit={()=>{setReviewOpen(false);setKind(picked.flight?'flights':'stays');shortlistRef.current?.scrollIntoView({behavior:'smooth',block:'start'});}}/></div>}

      {stayDetails && activeHotelQuery && <StayDetails inline key={`${stayDetails.stay.id}-${stayDetails.view}`} stay={stayDetails.stay} query={activeHotelQuery} format={format} initialView={stayDetails.view} onClose={()=>setStayDetails(null)} onBook={confirmStay}/>}
            {!searching && suggestions.length > 0 && (
              <div className="suggest">

                <div>
                  {suggestions.map((s) => (
                    <button key={s} type="button" className="chip" onClick={() => send(s)}>
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
          <form className="chat-form" onSubmit={onSubmit}>

            <div>
              <label className="sr-only" htmlFor="chat-input">
                Message mylz
              </label>
              <input
                ref={composerRef}
                id="chat-input"
                type="text"
                autoComplete="off"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder={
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

        <section className="results-pane" role={tab==="results"&&sideView==="cart"?"dialog":undefined} aria-modal={tab==="results"&&sideView==="cart"?true:undefined} aria-label={sideView==="cart"?"Your cart":"Results"} ref={resultsRef} tabIndex={-1}>
          <div className="side-panel-header">{sideView === "cart" && <div className="cart-heading"><h2>Your cart</h2><p>{`${[picked.flight,picked.stay].filter(Boolean).length} selected item${[picked.flight,picked.stay].filter(Boolean).length === 1 ? "" : "s"}`}</p></div>}<div className="side-panel-nav" role="group" aria-label="Results panel view"><button type="button" aria-pressed={sideView === "results"} onClick={() => setSideView("results")}>All results</button><button type="button" aria-pressed={sideView === "cart"} onClick={() => setSideView("cart")}>Cart <span>{[picked.flight,picked.stay].filter(Boolean).length}</span></button></div><button type="button" className="side-panel-close" aria-label="Close side panel" onClick={() => setTab("chat")}><CloseIcon size={16}/></button></div>
          {sideView === "cart" ? (<section className="selection-cart" aria-label="Selected trip items">
        <div className="cart-items">
          {picked.flight && <div className="cart-item"><span className="cart-item-icon"><FlyIcon/></span><div><small>FLIGHT</small><strong>{picked.flight.fromCode} → {picked.flight.toCode}</strong><span>{picked.flight.airline} · {fmtShort(picked.flight.depDate)}</span><span>{picked.flight.depTime}–{picked.flight.arrTime} · {fmtDuration(picked.flight.durationMin)} · {picked.flight.stops ? "1 stop" : "Direct"}</span><span className="cart-item-price">{format(picked.flight.priceGBP)} <small>· {q && travellersText(q)}</small></span></div><button type="button" className="cart-remove" aria-label="Remove flight from cart" onClick={() => setPicked(p=>({...p,flight:undefined}))}><CloseIcon size={15}/></button></div>}
          {picked.stay && <div className="cart-item"><span className="cart-item-icon"><BedIcon size={18}/></span><div><small>STAY</small><strong>{picked.stay.name}</strong><span>{picked.stay.booking ? `${picked.stay.booking.roomName} · ${picked.stay.booking.rateName} · ` : ""}{picked.stay.nights} nights · {hotelQuery ? stayCityName(hotelQuery) : destCity}</span>{hotelQuery && <span>{fmtShort(hotelQuery.date)}–{fmtShort(hotelQuery.returnDate!)} · {travellersText(hotelQuery)}</span>}<span className="cart-item-price">{format(picked.stay.pricePerNightGBP*picked.stay.nights)} <small>· {picked.stay.nights} nights</small></span></div><button type="button" className="cart-remove" aria-label="Remove stay from cart" onClick={() => setPicked(p=>({...p,stay:undefined}))}><CloseIcon size={15}/></button></div>}
        </div>
        {(picked.flight || picked.stay) ? <div className="cart-checkout"><h3>Price summary</h3><dl className="cart-breakdown">{picked.flight && <div><dt>Flights</dt><dd>{format(picked.flight.priceGBP)}</dd></div>}{picked.stay && <div><dt>Stay · {picked.stay.nights} nights</dt><dd>{format(picked.stay.pricePerNightGBP*picked.stay.nights)}</dd></div>}</dl><div className="cart-total" aria-live="polite"><small>Estimated total</small><strong>{format(tripTotal)}</strong></div><button type="button" className="btn-dark" disabled={Boolean(picked.flight) && expired} onClick={goToCheckout}>Go to Checkout <FlyIcon/></button><button type="button" className="cart-continue" onClick={()=>setTab("chat")}>Continue browsing</button></div> : <div className="cart-empty"><p>Your cart is empty.</p><button type="button" className="btn-outline sm" onClick={() => {if(result)setSideView("results");else setTab("chat");}}>Browse results</button></div>}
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
                <button type="button" role="tab" aria-selected={kind === "flights"} disabled={result.flights.length === 0} onClick={() => setKind("flights")}>
                  Flights <b>{result.flights.length > 0 ? flights.length : "—"}</b>
                </button>
                <button type="button" role="tab" aria-selected={kind === "stays"} onClick={openStays}>
                  Stays <b>{hotelQuery ? visibleStays.length : "—"}</b>
                </button>
              </div>

              <div className="results-meta">
                <p>
                  {kind === "flights" ? `We found (${flights.length}) flights for your trip.` : hotelQuery ? `Explore ${visibleStays.length} stay${visibleStays.length===1?"":"s"} for your destination.` : "Enter your hotel dates to see available stays."}
                  <span>
                    {kind === "flights" ? `${q.cabin} · ${travellersText(q)} · ${tripLabel}` : hotelQuery ? `${travellersText(hotelQuery)} · ${fmtShort(hotelQuery.date)} to ${fmtShort(hotelQuery.returnDate!)}` : "Hotel dates haven’t been selected."}
                  </span>
                </p>
                <small className="expires">{kind === "stays" ? "Sample stays" : expired ? "Sample results expired" : `Sample results · ${clock}`}</small>
              </div>

              <div className="workspace-filters">
                <span>{kind === "flights" ? `${q.cabin} · ${travellersText(q)}` : `Hotels in ${hotelQuery ? stayCityName(hotelQuery) : destCity}`}</span>
                {kind === "flights" && <button type="button" onClick={() => { setFlights(result.flights); setShown(4); }}>Clear filters</button>}
                {expired && kind === "flights" && <button type="button" onClick={() => void search("Refresh these trip options", q)}>Refresh results</button>}
              </div>
              {kind === "flights" && flights.length === 0 && <div className="workspace-empty"><h3>No flights match these filters.</h3><p>Try removing a filter to see more options.</p><button type="button" className="btn-outline sm" onClick={() => setFlights(result.flights)}>Show all flights</button></div>}

              {kind === "flights" &&
                flights.map((f) => (
                  <article key={f.id} className={`clean-flight${picked.flight?.id === f.id ? " is-picked" : ""}`}>
                    <div className="clean-flight-heading"><span className="airline-monogram" aria-hidden="true">{f.flightNo.slice(0,2)}</span><strong>{f.airline}</strong><small>{f.cabin} · {fmtShort(f.depDate)}</small></div>
                    <div className="clean-flight-body"><div className="clean-route"><div><strong>{f.depTime}</strong><small>{f.fromCode}</small></div><span><small>{fmtDuration(f.durationMin)}</small><i/><small>{f.stops ? "1 stop" : "Nonstop"}</small></span><div><strong>{f.arrTime}</strong><small>{f.toCode}{f.arrDate!==f.depDate ? " · +1 day" : ""}</small></div></div><div className="clean-price"><strong>{format(f.priceGBP)}</strong><small>Trip total</small></div></div>
                    {f.onward && <small className="clean-onward">Then {f.onward.fromCode} → {f.onward.toCode} · {fmtShort(f.onward.depDate)}</small>}
                    <div className="clean-flight-actions"><button type="button" className="link-btn" onClick={()=>setDetails(f)}>View Details <ChevronRightIcon/></button><button type="button" className="btn-dark sm" disabled={expired} onClick={()=>selectFlight(f)}>{expired ? "Expired" : picked.flight?.id===f.id ? "Remove" : "Add to cart"}</button></div>
                  </article>
                ))}



              {kind === "stays" && !hotelQuery && <div className="workspace-empty hotel-dates-needed"><h3>When would you like to stay?</h3><p>Tell Mylz your check-in date and checkout date or number of nights. We’ll keep your flight search unchanged.</p><button type="button" className="btn-outline sm" onClick={()=>{openStays();if(window.innerWidth <= 900) setTab("chat");}}>Enter dates in chat</button></div>}
              {kind === "stays" && hotelQuery && <div className="hotel-filter-bar"><button className="btn-outline sm" type="button" aria-expanded={stayFiltersOpen} onClick={()=>setStayFiltersOpen(!stayFiltersOpen)}>Filters {Object.values(stayFilters).filter(Boolean).length || ""}</button>{Object.values(stayFilters).some(Boolean)&&<button type="button" className="link-btn" onClick={()=>setStayFilters({})}>Clear filters</button>}</div>}
              {kind === "stays" && hotelQuery && stayFiltersOpen && <div className="hotel-filter-inputs"><label>Stars<select value={stayFilters.stars??""} onChange={e=>setStayFilters(f=>({...f,stars:Number(e.target.value)||undefined}))}><option value="">Any rating</option>{[3,4,5].map(n=><option key={n} value={n}>{n} stars</option>)}</select></label><label>Max total ({format(0).replace(/[\d.,\s]/g,"")})<input type="number" min="1" value={stayFilters.maxTotal?Math.round(stayFilters.maxTotal*rate):""} onChange={e=>setStayFilters(f=>({...f,maxTotal:e.target.value?Number(e.target.value)/rate:undefined}))}/></label><label><input type="checkbox" checked={stayFilters.breakfast??false} onChange={e=>setStayFilters(f=>({...f,breakfast:e.target.checked}))}/>Breakfast available</label><label><input type="checkbox" checked={stayFilters.freeCancellation??false} onChange={e=>setStayFilters(f=>({...f,freeCancellation:e.target.checked}))}/>Free cancellation</label></div>}
              {kind === "stays" && hotelQuery && <div className="stay-view-toolbar"><span>Change location in chat — your flights stay saved.</span><div role="group" aria-label="Hotel view"><button type="button" aria-pressed={stayView === "list"} onClick={() => setStayView("list")}>List</button><button type="button" aria-pressed={stayView === "map"} onClick={() => setStayView("map")}>Map</button></div></div>}
              {kind === "stays" && stayView === "map" && hotelQuery && <StayMap stays={visibleStays} query={hotelQuery} format={format} onSelect={selectStay} onDetails={stay=>setStayDetails({stay,view:"details"})} selectedId={picked.stay?.id}/>}
              {kind === "stays" && stayView === "list" && activeHotelQuery && visibleStays.map(stay => <StayCard key={stay.id} stay={stay} query={activeHotelQuery} format={format} selected={picked.stay?.id === stay.id} onDetails={()=>setStayDetails({stay,view:"details"})} onRooms={()=>selectStay(stay)}/>)}
              {kind === "stays" && hotelQuery && !visibleStays.length && <div className="workspace-empty"><h3>No stays match.</h3><p>Try fewer filters or a higher budget.</p><button type="button" className="btn-outline sm" onClick={()=>setStayFilters({})}>Clear hotel filters</button></div>}

            </>
          )}


          </>}
        </section>


      </div>





      {details && q && <FlightDetailsPopup flight={details} query={q} format={format} selected={picked.flight?.id===details.id} expired={expired} onClose={()=>setDetails(null)} onSelect={()=>selectFlight(details)}/>}

      {login && (
        <div className="sheet-backdrop" onMouseDown={(e) => e.target === e.currentTarget && setLogin(null)}>
          <div className="sheet login" role="dialog" aria-modal="true" aria-labelledby="login-title">
            <button type="button" className="sheet-close" aria-label="Close" onClick={() => setLogin(null)}>
              <CloseIcon size={18} />
            </button>
            <h2 id="login-title">{login === "book" ? "Your next journey, ready to review." : "Keep your journey close."}</h2>
            <p>{login === "book" ? "These are sample fares. Live booking and payment are not connected." : "Your trip is kept in this browser tab. Account sign-in is not connected."}</p>
            <p>Account services are not connected in this preview. You can continue planning here.</p>
            <button type="button" className="btn-dark sm guest" onClick={continueAsGuest}>
              Continue as guest
            </button>
            <small>Preview search uses sample inventory.</small>
          </div>
        </div>
      )}
    </div>
  );
}
