import { UUID, type ClientEvent, type EventMeta, type EventName } from "./events";
import { learnSignal, type Signals } from "./signals";

export const CONSENT_KEY = "mylz-analytics-consent-v1";
const SESSION_KEY = "mylz-analytics-session-v1";
const SIGNALS_KEY = "mylz-analytics-signals-v1";
const IDLE_MS = 30 * 60 * 1000;
const EXPIRY_MS = 30 * 86400000;
const MAX_BATCH = 20;

let queue: ClientEvent[] = [];
let timer: ReturnType<typeof setTimeout> | undefined;
let syncing = false;
let failures = 0;
let currentSession: { id: string; touched: number; conversations: string[] } | undefined;
const seen = new Set<string>();

export function analyticsAllowed() {
  if (typeof window === "undefined") return false;
  try { return Number(localStorage.getItem(CONSENT_KEY)) > Date.now(); }
  catch { return false; }
}

export function readSignals(): Signals {
  if (!analyticsAllowed()) return {};
  try {
    const saved: Signals = JSON.parse(localStorage.getItem(SIGNALS_KEY) ?? "{}");
    const keys = ["nonstop", "lowerPrice", "breakfast", "refundable"] as const;
    return Object.fromEntries(keys.map(key => [key, Array.isArray(saved?.[key]) ? saved[key].filter(value => typeof value === "string" && UUID.test(value)).slice(-6) : []]));
  } catch { return {}; }
}

export function resetAnalyticsMemory() {
  queue = [];
  clearTimeout(timer);
  timer = undefined;
  failures = 0;
  seen.clear();
  currentSession = undefined;
}

function clear() {
  resetAnalyticsMemory();
  try {
    localStorage.removeItem(CONSENT_KEY);
    localStorage.removeItem(SIGNALS_KEY);
    sessionStorage.removeItem(SESSION_KEY);
  } catch { /* Storage may be disabled. */ }
  window.dispatchEvent(new Event(CONSENT_KEY));
}

export async function changeAnalyticsConsent(enabled: boolean) {
  if (!enabled) clear();
  try {
    const response = await fetch("/api/analytics/consent", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enabled }),
    });
    if (!response.ok) return false;
    if (enabled) {
      localStorage.setItem(CONSENT_KEY, String(Date.now() + EXPIRY_MS));
      window.dispatchEvent(new Event(CONSENT_KEY));
    }
    return true;
  } catch { return false; }
}

function sessionAt(now: number) {
  try { currentSession ??= JSON.parse(sessionStorage.getItem(SESSION_KEY) ?? "null") ?? undefined; }
  catch { /* In-memory session still works. */ }
  if (!currentSession || !UUID.test(currentSession.id) || now - currentSession.touched > IDLE_MS) {
    currentSession = { id: crypto.randomUUID(), touched: now, conversations: [] };
    seen.clear();
  }
  currentSession.touched = now;
  return currentSession;
}

function schedule(delay = 1200) {
  if (!timer) timer = setTimeout(() => { timer = undefined; void flushAnalytics(); }, delay);
}

export function track(
  conversation: string, name: EventName, meta: EventMeta = {},
  context: { search?: string; booking?: string; once?: string; offeredChoice?: boolean; learn?: boolean } = {},
) {
  if (!analyticsAllowed()) return;
  try {
    const ts = Date.now();
    const current = sessionAt(ts);
    const eventBase = { ts, session: current.id, conversation };
    if (!current.conversations.includes(conversation)) {
      queue.push({ ...eventBase, id: crypto.randomUUID(), name: "conversation_started", meta: {} });
      current.conversations = [...current.conversations.slice(-49), conversation];
    }
    if (name !== "conversation_started") {
      const key = context.once ? conversation + "/" + name + "/" + context.once : undefined;
      if (key && seen.has(key)) return;
      if (key) {
        if (seen.size >= 1000) seen.clear();
        seen.add(key);
      }
      const event: ClientEvent = { ...eventBase, id: crypto.randomUUID(), name, meta, search: context.search, booking: context.booking };
      queue.push(event);
      if (queue.length > 200) queue = queue.slice(-200);
      if (context.learn !== false && (name === "filters_applied" || name === "option_selected")) {
        const previous = readSignals();
        const next = learnSignal(previous, event, context.offeredChoice);
        if (next !== previous) localStorage.setItem(SIGNALS_KEY, JSON.stringify(next));
      }
    }
    schedule();
    try { sessionStorage.setItem(SESSION_KEY, JSON.stringify(current)); } catch { /* Optional. */ }
  } catch { /* Analytics is never required by chat or checkout. */ }
}

export async function flushAnalytics() {
  if (syncing || !queue.length || !analyticsAllowed()) return;
  syncing = true;
  const batch = queue.slice(0, MAX_BATCH);
  try {
    const response = await fetch("/api/analytics", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify(batch), keepalive: true,
    });
    if (response.status === 403) { clear(); return; }
    if (!response.ok && response.status !== 400) throw new Error("Analytics unavailable");
    const sent = new Set(batch.map(event => event.id));
    queue = queue.filter(event => !sent.has(event.id));
    failures = 0;
  } catch {
    failures++;
    if (failures >= 5) {
      const dropped = new Set(batch.map(event => event.id));
      queue = queue.filter(event => !dropped.has(event.id));
      failures = 0;
    }
  } finally {
    syncing = false;
    if (queue.length && analyticsAllowed()) schedule(failures ? Math.min(30000, 1200 * 2 ** failures) : 1200);
  }
}
