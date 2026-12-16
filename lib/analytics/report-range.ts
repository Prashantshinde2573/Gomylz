export const DAY_MS = 86400000;

export function reportRange(params: URLSearchParams, now: number) {
  const from = params.get("from");
  const to = params.get("to");
  if (from === null && to === null) {
    const days = Number(params.get("days") ?? "7");
    if (!Number.isInteger(days) || days < 1 || days > 30) return null;
    return { since: now - days * DAY_MS, until: now, days };
  }
  function date(value: string | null) {
    if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return NaN;
    const time = Date.parse(value);
    return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value ? time : NaN;
  }
  const start = date(from), end = date(to);
  if (!Number.isFinite(start) || !Number.isFinite(end) || start > end || end > now || start < Math.floor(now / DAY_MS) * DAY_MS - 29 * DAY_MS) return null;
  return { since: start, until: Math.min(now, end + DAY_MS - 1), days: (end - start) / DAY_MS + 1 };
}
