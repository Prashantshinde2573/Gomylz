import { DatabaseSync } from "node:sqlite";
import type { AnalyticsEvent, ClientEvent } from "./events";

export const RETENTION_MS = 30 * 86400000;
const MAX_REPORT_ROWS = 100000;

export function openAnalytics(path: string) {
  const db = new DatabaseSync(path, { timeout: 250 });
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS analytics_consent (
      subject TEXT PRIMARY KEY,
      expires_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS analytics_event (
      seq INTEGER PRIMARY KEY,
      event_id TEXT NOT NULL,
      timestamp INTEGER NOT NULL,
      received_at INTEGER NOT NULL,
      subject TEXT NOT NULL REFERENCES analytics_consent(subject) ON DELETE CASCADE,
      session_id TEXT NOT NULL,
      conversation_id TEXT NOT NULL,
      search_id TEXT,
      booking_id TEXT,
      name TEXT NOT NULL,
      mode TEXT NOT NULL CHECK (mode IN ('demo', 'live')),
      metadata TEXT NOT NULL CHECK (json_valid(metadata)),
      UNIQUE(subject, event_id)
    );
    CREATE INDEX IF NOT EXISTS analytics_event_time ON analytics_event(timestamp);
    CREATE INDEX IF NOT EXISTS analytics_event_subject_received ON analytics_event(subject, received_at);
  `);
  let lastCleanup = 0;
  function purge(now: number) {
    if (now - lastCleanup < 60000) return;
    db.prepare("DELETE FROM analytics_event WHERE timestamp < ?").run(now - RETENTION_MS);
    db.prepare("DELETE FROM analytics_consent WHERE expires_at <= ?").run(now);
    lastCleanup = now;
  }

  const active = (subject: string, now: number) =>
    Boolean(db.prepare("SELECT 1 FROM analytics_consent WHERE subject = ? AND expires_at > ?").get(subject, now));
  return {
    close: () => db.close(),
    active,
    allow(subject: string, expiresAt: number, now: number) {
      purge(now);
      db.prepare("INSERT INTO analytics_consent VALUES (?, ?) ON CONFLICT(subject) DO UPDATE SET expires_at = excluded.expires_at").run(subject, expiresAt);
    },
    revoke(subject: string) {
      db.prepare("DELETE FROM analytics_consent WHERE subject = ?").run(subject);
    },
    ingestDemo(subject: string, events: ClientEvent[], now: number) {
      purge(now);
      db.exec("BEGIN IMMEDIATE");
      try {
        if (!active(subject, now)) {
          db.exec("ROLLBACK");
          return "consent_required";
        }
        const count = db.prepare("SELECT count(*) AS n FROM analytics_event WHERE subject = ? AND received_at >= ?").get(subject, now - 300000);
        if (Number(count?.n) + events.length > 600) {
          db.exec("ROLLBACK");
          return "rate_limited";
        }
        const insert = db.prepare(`
          INSERT INTO analytics_event
          (event_id, timestamp, received_at, subject, session_id, conversation_id, search_id, booking_id, name, mode, metadata)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'demo', ?) ON CONFLICT(subject, event_id) DO NOTHING
        `);
        for (const event of events) insert.run(event.id, event.ts, now, subject, event.session, event.conversation, event.search ?? null, event.booking ?? null, event.name, JSON.stringify(event.meta));
        db.exec("COMMIT");
        return "ok";
      } catch (error) {
        db.exec("ROLLBACK");
        throw error;
      }
    },
    readWindow(since: number, until: number, now = until): AnalyticsEvent[] | null {
      purge(now);
      const rows = db.prepare(`
        SELECT event_id AS id, timestamp AS ts, subject, session_id AS session, conversation_id AS conversation,
          search_id AS search, booking_id AS booking, name, mode, metadata
        FROM analytics_event
        WHERE timestamp >= ? AND timestamp <= ?
        ORDER BY timestamp, seq LIMIT ?
      `).all(since, until, MAX_REPORT_ROWS + 1);
      if (rows.length > MAX_REPORT_ROWS) return null;
      return rows.map(({ metadata, ...row }) => ({ ...row, meta: JSON.parse(String(metadata)) }) as AnalyticsEvent);
    },
  };
}
