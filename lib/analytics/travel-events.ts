import { budgetBand, type Budget, type EventMeta, type Filter, type Product } from "./events";

export function requestedBudget(text: string, rate: number): Budget | undefined {
  const match = /\b(?:under|below|less than|up to|max(?:imum)?|budget(?:\s+of)?)\s*(₹|£|\$|€|INR|GBP|USD|EUR)?\s*(\d[\d,]*(?:\.\d+)?)\s*(k|lakh)?\b/i.exec(text);
  if (!match) return;
  const currency = match[1]?.toUpperCase();
  const conversion = currency === "₹" || currency === "INR" ? 107
    : currency === "£" || currency === "GBP" ? 1
    : currency === "$" || currency === "USD" ? 1.27
    : currency === "€" || currency === "EUR" ? 1.17 : rate;
  const units = match[3]?.toLowerCase() === "k" ? 1000 : match[3]?.toLowerCase() === "lakh" ? 100000 : 1;
  return conversion > 0 ? budgetBand(Number(match[2].replaceAll(",", "")) * units / conversion) : undefined;
}

export function filterMetadata(text: string, product: Product, rate: number): EventMeta {
  const filters: Filter[] = [];
  const rules: [Filter, RegExp][] = [
    ["direct", /\b(?:direct|non[ -]?stop)\b/i], ["price", /\b(?:under|below|less than|budget|cheaper|cheapest|affordable)\b/i],
    ["stars", /\b[345]\s*[- ]?stars?\b/i], ["breakfast", /\bbreakfast\b/i], ["refundable", /\b(?:refund|refundab\w*|cancellation)\b/i],
    ["style", /\b(?:luxury|boutique|budget-friendly)\b/i], ["airline", /\b(?:airlines?|carrier)\b/i],
    ["time", /\b(?:morning|evening|afternoon|depart after|depart before)\b/i],
    ["baggage", /\b(?:bags?|baggage|luggage)\b/i], ["sort", /\b(?:sort|cheapest|fastest)\b/i],
    ["reset", /\b(?:clear|reset|show all)\b/i],
  ];
  for (const [filter, pattern] of rules) if (pattern.test(text)) filters.push(filter);
  const budget = requestedBudget(text, rate);
  return {
    product, filters,
    ...(budget ? { budget, budgetScope: product === "flight" ? "flight_total" : /\b(?:nightly|per night|a night)\b/i.test(text) ? "stay_nightly" : "stay_total" } : {}),
  };
}
