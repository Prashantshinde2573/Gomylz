import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { isAbsolute } from "node:path";
import { UUID } from "./events";
import type { openAnalytics } from "./store";

export const COOKIE = "mylz_analytics_v1";
export const CONSENT_SECONDS = 30 * 86400;
let store: ReturnType<typeof openAnalytics> | undefined;

export async function getAnalytics() {
  const pathname = process.env.MYLZ_ANALYTICS_DB;
  const secret = process.env.MYLZ_ANALYTICS_SECRET;
  if (!pathname || !isAbsolute(pathname) || !secret || secret.length < 32) return null;
  if (!store) {
    const { openAnalytics: connect } = await import("./store");
    store ??= connect(pathname);
  }
  return { store, secret };
}

export function sameOrigin(request: Request) {
  return request.headers.get("origin") === (process.env.MYLZ_ANALYTICS_ORIGIN ?? new URL(request.url).origin);
}

function equal(a: string, b: string) {
  const digest = (value: string) => createHash("sha256").update(value).digest();
  return timingSafeEqual(digest(a), digest(b));
}

export function signedConsent(subject: string, expiry: number, secret: string) {
  const value = subject + "." + expiry;
  return value + "." + createHmac("sha256", secret).update(value).digest("base64url");
}

export function consentSubject(request: Request, secret: string, now: number) {
  const cookie = request.headers.get("cookie")?.split(";").map(part => part.trim()).find(part => part.startsWith(COOKIE + "="));
  const token = cookie?.slice(COOKIE.length + 1);
  if (!token || token.length > 110) return null;
  const [subject, expiry] = token.split(".");
  return UUID.test(subject) && /^\d{13}$/.test(expiry ?? "") && Number(expiry) > now
    && equal(token, signedConsent(subject, Number(expiry), secret)) ? subject : null;
}

export function reportAuthorized(request: Request) {
  const token = process.env.MYLZ_ANALYTICS_REPORT_TOKEN;
  const candidate = request.headers.get("authorization");
  return Boolean(token && token.length >= 32 && candidate && candidate.length <= 512 && equal(candidate, "Bearer " + token));
}

export async function boundedJson(request: Request, limit: number): Promise<unknown> {
  const reader = request.body?.getReader();
  if (!reader) return null;
  const decoder = new TextDecoder();
  let bytes = 0;
  let body = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > limit) {
        await reader.cancel();
        return null;
      }
      body += decoder.decode(value, { stream: true });
    }
    return JSON.parse(body + decoder.decode());
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}
