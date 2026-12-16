import { randomUUID } from "node:crypto";
import { boundedJson, CONSENT_SECONDS, consentSubject, COOKIE, getAnalytics, sameOrigin, signedConsent } from "../../../../lib/analytics/server";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!sameOrigin(request)) return new Response(null, { status: 403 });
  const body = await boundedJson(request, 128) as { enabled?: unknown } | null;
  if (typeof body?.enabled !== "boolean") return new Response(null, { status: 400 });
  try {
    const analytics = await getAnalytics();
    if (!analytics) return new Response(null, { status: 503 });
    const now = Date.now();
    const previous = consentSubject(request, analytics.secret, now);
    let value = "";
    if (body.enabled) {
      const subject = previous && analytics.store.active(previous, now) ? previous : randomUUID();
      const expiry = now + CONSENT_SECONDS * 1000;
      analytics.store.allow(subject, expiry, now);
      value = signedConsent(subject, expiry, analytics.secret);
    } else if (previous) {
      analytics.store.revoke(previous);
    }
    const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
    return new Response(null, {
      status: 204,
      headers: {
        "Cache-Control": "no-store",
        "Set-Cookie": COOKIE + "=" + value + "; HttpOnly; SameSite=Strict; Path=/api/analytics; Max-Age=" + (body.enabled ? CONSENT_SECONDS : 0) + secure,
      },
    });
  } catch {
    return new Response(null, { status: 503 });
  }
}
