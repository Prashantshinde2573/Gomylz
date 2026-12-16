import { validateEvent } from "../../../lib/analytics/events";
import { boundedJson, consentSubject, getAnalytics, sameOrigin } from "../../../lib/analytics/server";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!sameOrigin(request)) return new Response(null, { status: 403 });
  try {
    const analytics = await getAnalytics();
    if (!analytics) return new Response(null, { status: 503 });
    const now = Date.now();
    const subject = consentSubject(request, analytics.secret, now);
    if (!subject) return new Response(null, { status: 403 });
    const body = await boundedJson(request, 16000);
    if (!Array.isArray(body) || !body.length || body.length > 20) return new Response(null, { status: 400 });
    const events = body.map(value => validateEvent(value, now));
    if (events.some(event => !event)) return new Response(null, { status: 400 });
    const outcome = analytics.store.ingestDemo(subject, events.filter(event => event !== null), now);
    return new Response(null, { status: outcome === "ok" ? 204 : outcome === "rate_limited" ? 429 : 403 });
  } catch {
    return new Response(null, { status: 503 });
  }
}
