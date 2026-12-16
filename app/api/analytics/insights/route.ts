import { analyseEvents } from "../../../../lib/analytics/insights";
import { reportRange } from "../../../../lib/analytics/report-range";
import { getAnalytics, reportAuthorized } from "../../../../lib/analytics/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!reportAuthorized(request)) return new Response(null, { status: 403 });
  const now = Date.now();
  const range = reportRange(new URL(request.url).searchParams, now);
  if (!range) return new Response(null, { status: 400 });
  try {
    const analytics = await getAnalytics();
    if (!analytics) return new Response(null, { status: 503 });
    const events = analytics.store.readWindow(range.since, range.until, now);
    if (!events) return Response.json({ error: "Choose a shorter reporting window." }, { status: 422 });
    return Response.json({
      ...range,
      demo: analyseEvents(events.filter(event => event.mode === "demo"), now),
      live: analyseEvents(events.filter(event => event.mode === "live"), now),
    }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return new Response(null, { status: 503 });
  }
}
