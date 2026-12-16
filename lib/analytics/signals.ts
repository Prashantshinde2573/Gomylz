import type { ClientEvent, Filter } from "./events";

type Signal = "nonstop" | "lowerPrice" | "breakfast" | "refundable";
export type Signals = Partial<Record<Signal, string[]>>;
const styleFilters: Filter[] = ["breakfast", "refundable"];

export function learnSignal(current: Signals, event: ClientEvent, offeredChoice = false): Signals {
  if (!event.search) return current;
  const keys: Signal[] = [];
  if (event.name === "option_selected" && event.meta.product === "flight" && offeredChoice) {
    const prior = current.nonstop ?? [];
    if (event.meta.nonstop) keys.push("nonstop");
    else if (prior.length) return { ...current, nonstop: prior.slice(0, -1) };
  }
  if (event.name === "filters_applied") {
    if (event.meta.filters?.includes("price") && event.meta.budget) keys.push("lowerPrice");
    if (event.meta.product === "hotel") {
      for (const key of styleFilters) if (event.meta.filters?.includes(key)) keys.push(key as Signal);
    }
  }
  let next = current;
  for (const key of keys) {
    const seen = current[key] ?? [];
    if (!seen.includes(event.search)) next = { ...next, [key]: [...seen, event.search].slice(-6) };
  }
  return next;
}

export function suggestedSignals(current: Signals) {
  return {
    nonstop: (current.nonstop?.length ?? 0) >= 3,
    lowerPrice: (current.lowerPrice?.length ?? 0) >= 3,
    breakfast: (current.breakfast?.length ?? 0) >= 3,
    refundable: (current.refundable?.length ?? 0) >= 3,
  };
}

export function prioritizeFlights<T extends { stops: number; priceGBP: number; onward?: { stops: number } }>(items: T[], signals: Signals) {
  const hints = suggestedSignals(signals);
  if (!hints.nonstop && !hints.lowerPrice) return items;
  const direct = (item: T) => item.stops === 0 && (!item.onward || item.onward.stops === 0);
  return [...items].sort((a, b) =>
    (hints.nonstop ? Number(direct(b)) - Number(direct(a)) : 0) || (hints.lowerPrice ? a.priceGBP - b.priceGBP : 0),
  );
}
