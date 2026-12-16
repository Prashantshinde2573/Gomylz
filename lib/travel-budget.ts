const CURRENCY = "INR|GBP|USD|EUR|₹|£|\\$|€";
const AMOUNT = `(?:(${CURRENCY})\\s*)?(\\d[\\d,]*(?:\\.\\d+)?)\\s*(k|lakh|lac)?\\b(?:\\s*(${CURRENCY}))?`;

export function travelBudget(text: string, rate: number, allowBare = false): number | undefined {
  const qualifier = "under|below|less than|up to|max(?:imum)?|budget(?:\\s+(?:of|to|is|around|about|roughly|approximately))*|around|about";
  const match = text.match(new RegExp(`\\b(?:${qualifier})\\s*${AMOUNT}`, "i"))
    ?? (allowBare ? text.trim().match(new RegExp(`^${AMOUNT}(?:\\s*(?:per night|nightly|total))?[.!]?$`, "i")) : null);
  if (!match) return;
  if (/^\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b/i.test(text.slice((match.index ?? 0) + match[0].length))) return;
  const currency = (match[1] ?? match[4])?.toUpperCase();
  const conversion = currency === "₹" || currency === "INR" ? ([1, 1.17, 1.27].includes(rate) ? 107 : rate)
    : currency === "£" || currency === "GBP" ? 1
    : currency === "€" || currency === "EUR" ? 1.17
    : currency === "$" || currency === "USD" ? 1.27 : rate;
  const unit = match[3]?.toLowerCase();
  const amount = Number(match[2].replaceAll(",", "")) * (unit === "k" ? 1000 : unit ? 100000 : 1);
  return Number.isFinite(amount) && conversion > 0 ? amount / conversion : undefined;
}
