import { CITIES, cityForPlace, type City } from "./airports";
import { collectFlightIntake, datesIn } from "./flight-intake";
import { DESTINATION_GUIDES, type DiscoveryStyle } from "./destination-guides";
import { travelBudget } from "./travel-budget";
import type { TravelPreferences } from "./travel-preferences";

const STYLE_WORDS: Record<DiscoveryStyle, RegExp> = {
  budget: /\b(?:budget[ -]friendly|low[ -]cost|cheap(?:er|est)?|affordable|free activities|on a budget)\b/i,
  luxury: /\b(?:luxury|upscale|high[ -]end)\b/i,
  adventure: /\b(?:adventure|hikes?|hiking|trek(?:king)?|surf(?:ing)?|snorkell?ing)\b/i,
  family: /\b(?:famil(?:y|ies)|with (?:my |our |the )?(?:children|kids))\b/i,
  couple: /\b(?:couples?|romantic|honeymoon|anniversary)\b/i,
  quiet: /\b(?:peaceful|tranquil|quiet|relax(?:ed|ing|ation)?|slow[ -]paced)\b/i,
  beach: /\b(?:beach(?:es)?|seaside|coastal)\b/i,
  culture: /\b(?:culture|cultural|museums?|history|heritage)\b/i,
  nature: /\b(?:nature|outdoors|parks?|gardens?|wildlife)\b/i,
};
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DEFAULT_LABELS: Record<DiscoveryStyle, string> = {
  budget: "free activities", luxury: "upscale options", adventure: "outdoor activities", family: "family outings",
  couple: "ideas for couples", quiet: "a slower pace", beach: "beach time", culture: "culture and heritage", nature: "nature",
};

export type DiscoveryContext = {
  origin?: string;
  departure?: string;
  budget?: number | null;
  styles?: DiscoveryStyle[];
  timing?: "weekend" | "weekdays";
  flexibility?: "flexible" | "fixed";
  month?: number;
};

export const attractionRequest = /\b(?:attractions?|things to do|what (?:can|should) (?:we|i) do|sightseeing|places to visit)\b/i;

export function discoveryStyles(text: string): DiscoveryStyle[] {
  return (Object.keys(STYLE_WORDS) as DiscoveryStyle[]).filter(style => STYLE_WORDS[style].test(text));
}

export function discoveryUpdate(text: string, today: string, rate: number, previous?: DiscoveryContext): DiscoveryContext {
  const places = collectFlightIntake(text, today);
  const dates = datesIn(text, today);
  const styles = discoveryStyles(text);
  const budget = travelBudget(text, rate, Boolean(previous));
  const month = MONTHS.findIndex(value => new RegExp("\\b" + value + "\\b", "i").test(text)) + 1;
  const keepStyles = previous?.styles?.filter(style => !(style === "budget" && styles.includes("luxury") || style === "luxury" && styles.includes("budget")));
  return {
    origin: places.from?.cityCode ?? previous?.origin,
    departure: dates.find(date => date.date >= today && Number.isFinite(Date.parse(date.date)) && new Date(date.date).toISOString().startsWith(date.date))?.date ?? previous?.departure,
    budget: /\b(?:any budget|no budget limit|ignore (?:my |the )?budget)\b/i.test(text) ? null : budget ?? previous?.budget,
    styles: /\b(?:any style|change the style|no style preference)\b/i.test(text) ? []
      : styles.length ? /\binstead\b/i.test(text) ? styles : [...new Set([...(keepStyles ?? []), ...styles])] : previous?.styles,
    timing: /\bweekends?\b/i.test(text) ? "weekend" : /\bweekdays?\b/i.test(text) ? "weekdays" : previous?.timing,
    flexibility: /\b(?:fixed|exact) dates?\b/i.test(text) ? "fixed" : /\bflexible\b/i.test(text) ? "flexible" : previous?.flexibility,
    month: month || previous?.month,
  };
}

export type DestinationIdea = {
  code: string;
  city: string;
  country: string;
  feature: string;
  detail: string;
  source: string;
  url: string;
  why: string[];
  prompt: string;
};

function distance(a: City, b: City): number {
  const radians = Math.PI / 180;
  return Math.sin((b.lat - a.lat) * radians / 2) ** 2
    + Math.cos(a.lat * radians) * Math.cos(b.lat * radians) * Math.sin((b.lon - a.lon) * radians / 2) ** 2;
}

export function recommendDestinations(context: DiscoveryContext, saved: TravelPreferences, limit = 4) {
  const styles = context.styles ?? saved.styles;
  const budget = context.budget === undefined ? saved.tripBudgetGBP : context.budget;
  const priorities = budget == null ? styles : [...new Set<DiscoveryStyle>([...styles, "budget"])];
  const origin = context.origin ? cityForPlace(context.origin) : undefined;
  const shortTrip = (context.timing ?? saved.timing) === "weekend";
  const candidates = CITIES.flatMap(city => {
    const fact = DESTINATION_GUIDES[city.code];
    if (!fact || city.code === origin?.code) return [];
    const matching = priorities.filter(style => fact.styles.includes(style));
    const preferred = saved.destinations.includes(city.code);
    const score = matching.length * 4 + Number(preferred);
    const why = matching.map(style => DEFAULT_LABELS[style]);
    if (preferred) why.push("saved destination");
    const from = origin ? " from " + origin.city : "";
    const date = context.departure ? " departing " + context.departure : "";
    const prompt = "Find flights" + from + " to " + city.city + date;
    const idea = { code: city.code, city: city.city, country: city.country, feature: fact.name, detail: fact.detail, source: fact.source, url: fact.url, why, prompt };
    return [{ idea, score, matching, distance: origin ? distance(origin, city) : 0 }];
  });
  const rank = candidates.sort((a, b) => b.score - a.score || (shortTrip ? a.distance - b.distance : 0) || a.idea.city.localeCompare(b.idea.city));
  const matching = rank.filter(item => item.matching.length);
  const shortlist = priorities.length && matching.length ? matching : rank;
  return {
    ideas: shortlist.slice(0, limit).map(item => item.idea),
    alternative: priorities.length > 0 && matching.length === 0,
    hasBudget: budget != null,
    month: !context.departure ? MONTHS[(context.month ?? saved.travelMonth ?? 0) - 1] : undefined,
    flexibility: context.flexibility ?? saved.flexibility,
  };
}

export function destinationActivity(code: string): DestinationIdea | undefined {
  const city = cityForPlace(code);
  const fact = city && DESTINATION_GUIDES[city.code];
  if (!city || !fact) return;
  return {
    code: city.code, city: city.city, country: city.country, feature: fact.name, detail: fact.detail,
    source: fact.source, url: fact.url, why: [], prompt: "",
  };
}
