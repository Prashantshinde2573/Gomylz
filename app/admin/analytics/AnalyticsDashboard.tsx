"use client";

import { useEffect, useRef, useState } from "react";
import { Activity, ArrowDown, ArrowRight, BedDouble, CalendarDays, ChartNoAxesCombined, CircleAlert, Clock3, Filter, Globe2, LockKeyhole, MessageSquare, MousePointer2, Plane, ShoppingBag, UsersRound } from "lucide-react";
import { DASHBOARD_STAGES, ratio, type AnalyticsReport, type DailyActivity } from "@/lib/analytics/insights";
import { DAY_MS } from "@/lib/analytics/report-range";
import { cityForPlace } from "@/lib/airports";
import ui from "./analytics.module.css";

type Mode = "demo" | "live";
type Range = { from: string; to: string };
type Report = { demo: AnalyticsReport; live: AnalyticsReport; since: number; until: number; days: number };
type Count = { key: string; count: number };

const STAGE_LABELS = {
  chatStarted: "Conversation started", intentIdentified: "Travel intent identified", searchInitiated: "Search initiated",
  resultsViewed: "Results viewed", optionSelected: "Option selected", bookingInitiated: "Booking initiated", bookingCompleted: "Booking completed",
};
const number = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 1 });
const percent = new Intl.NumberFormat("en-GB", { style: "percent", maximumFractionDigits: 1 });
const dateLabel = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const iso = (timestamp: number) => new Date(timestamp).toISOString().slice(0, 10);
const formatRate = (rate: number | null) => rate === null ? "—" : percent.format(rate);
const city = (code: string) => code === "unknown" ? "Unknown destination" : cityForPlace(code)?.city ?? code;
const title = (key: string) => key ? key[0].toUpperCase() + key.slice(1).replaceAll("_", " ") : key;
const scoped = (key: string) => key.split("/").map(title).join(" · ");
const budgetScope = { flight_total: "Flight total", stay_total: "Stay total", stay_nightly: "Per night", discovery: "Discovery", unspecified: "Unspecified" };
const budgetLabels = { under_100: "Under £100", "100_249": "£100–£249", "250_499": "£250–£499", "500_999": "£500–£999", "1000_plus": "£1,000+" };

function budgetLabel(key: string) {
  const [scope, band] = key.split("/") as [keyof typeof budgetScope, keyof typeof budgetLabels];
  return (budgetScope[scope] ?? title(scope)) + " · " + (budgetLabels[band] ?? title(band));
}

function optionLabel(key: string) {
  const [type, code, detail, routing] = key.split("/");
  const category = type === "hotel" && /^[345]$/.test(detail) ? detail + " stars" : title(detail ?? "");
  return [title(type), city(code), category, routing && title(routing)].filter(Boolean).join(" · ");
}

function RankedPanel({ heading, detail, rows, label = title }: {
  heading: string; detail: string; rows: Count[]; label?: (key: string) => string;
}) {
  return <section className={ui.panel}>
    <h2>{heading}</h2><p className={ui.description}>{detail}</p>
    {rows.length === 0 ? <p className={ui.emptyRow}>No events for this range.</p> : <table className={ui.ranked}>
      <thead><tr><th scope="col">{heading}</th><th scope="col">Count</th></tr></thead>
      <tbody>{rows.map(row => <tr key={row.key}>
        <th scope="row"><span>{label(row.key)}</span><span className={ui.spark} aria-hidden="true">
          <span className={ui.sparkFill} style={{ width: row.count / rows[0].count * 100 + "%" }}/>
        </span></th>
        <td>{number.format(row.count)}</td>
      </tr>)}</tbody>
    </table>}
  </section>;
}

function BookingFunnel({ report }: { report: AnalyticsReport }) {
  return <section className={ui.panel} id="booking-funnel">
    <div className={ui.panelHead}><div><h2>Booking funnel</h2><p className={ui.description}>Distinct conversations reaching each step, in order.</p></div><Filter size={19} aria-hidden="true"/></div>
    <ol className={ui.funnel}>
      {DASHBOARD_STAGES.map((stage, index) => {
        const count = report.funnel[stage];
        const width = ratio(count, report.funnel.chatStarted) ?? 0;
        const previous = index === 0 ? null : ratio(count, report.funnel[DASHBOARD_STAGES[index - 1]]);
        return <li key={stage}>
          <div><span>{STAGE_LABELS[stage]}</span><strong>{number.format(count)}</strong></div>
          <div className={ui.funnelTrack} aria-hidden="true"><span style={{ width: width * 100 + "%" }}/></div>
          <small>{index === 0 ? "Starting cohort" : formatRate(previous) + " of previous step"}</small>
        </li>;
      })}
    </ol>
  </section>;
}

function dateRows(report: AnalyticsReport, range: Range): DailyActivity[] {
  const byDate = new Map(report.daily.map(day => [day.date, day]));
  const since = Date.parse(range.from), until = Date.parse(range.to);
  return Array.from({ length: Math.min(30, (until - since) / DAY_MS + 1) }, (_, index) => {
    const date = iso(since + index * DAY_MS);
    return byDate.get(date) ?? { date, conversations: 0, messages: 0, flights: 0, hotels: 0, views: 0, bookings: 0, completions: 0 };
  });
}

function TrendChart({ rows, total }: { rows: DailyActivity[]; total: number }) {
  const peak = Math.max(0, ...rows.flatMap(row => [row.flights, row.hotels]));
  return <section className={ui.panel}>
    <div className={ui.panelHead}><div><h2>Search activity</h2><p className={ui.description}>{number.format(total)} flight and stay searches</p></div><Activity size={19} aria-hidden="true"/></div>
    <div className={ui.legend}><span><i className={ui.flightKey}/> Flights</span><span><i className={ui.stayKey}/> Stays</span></div>
    {!peak ? <p className={ui.emptyRow}>No flight or stay searches in this range.</p> : <div className={ui.chart} aria-hidden="true">
      <div className={ui.axis}><span>{peak}</span><span>{number.format(peak / 2)}</span><span>0</span></div>
      <div className={ui.plot} style={{ gridTemplateColumns: "repeat(" + rows.length + ", minmax(19px, 1fr))" }}>
        {rows.map((row, index) => <div className={ui.day} key={row.date} title={dateLabel.format(new Date(row.date)) + " · " + row.flights + " flights · " + row.hotels + " stays"}>
          <div className={ui.bars}>
            <span className={ui.flightKey} style={{ height: row.flights / peak * 100 + "%" }}/>
            <span className={ui.stayKey} style={{ height: row.hotels / peak * 100 + "%" }}/>
          </div>
          <small>{index % Math.ceil(rows.length / 7) === 0 ? dateLabel.format(new Date(row.date)) : ""}</small>
        </div>)}
      </div>
    </div>}
  </section>;
}

export function AnalyticsDashboard({ today }: { today: number }) {
  const latest = iso(today);
  const earliest = iso(today - 29 * DAY_MS);
  const defaultRange = { from: iso(today - 6 * DAY_MS), to: latest };
  const [range, setRange] = useState<Range>(defaultRange);
  const [applied, setApplied] = useState<Range>(defaultRange);
  const [mode, setMode] = useState<Mode>("live");
  const [access, setAccess] = useState("");
  const [data, setData] = useState<Report | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const token = useRef("");
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);

  async function load(selection: Range, secret: string) {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setError("");
    setBusy(true);
    try {
      const response = await fetch("/api/analytics/insights?" + new URLSearchParams(selection), {
        headers: { Authorization: "Bearer " + secret }, cache: "no-store", signal: controller.signal,
      });
      if (controller.signal.aborted) return;
      if (response.status === 403) {
        token.current = "";
        setData(null);
        setError("That report token was not accepted. Check it and try again.");
        return;
      }
      if (!response.ok) {
        setError(response.status === 400 ? "Choose dates within the last 30 days."
          : response.status === 422 ? "This range has too many events. Choose a shorter range."
          : "Reporting is unavailable. Check the analytics configuration and try again.");
        return;
      }
      const report: Report = await response.json();
      if (!controller.signal.aborted) {
        token.current = secret;
        setAccess("");
        setApplied(selection);
        setData(report);
      }
    } catch {
      if (!controller.signal.aborted) setError("The report could not be loaded. Try again.");
    } finally {
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  function lock() {
    request.current?.abort();
    token.current = "";
    setAccess("");
    setData(null);
    setError("");
    setBusy(false);
  }

  const report = data?.[mode];
  const rows = report ? dateRows(report, applied) : [];
  const k = report?.summary;
  const metrics = k ? [
    { label: "AI conversations", value: number.format(k.conversations), foot: "Distinct chats started", icon: MessageSquare },
    { label: "Unique active users", value: number.format(k.uniqueUsers), foot: "Opted-in browser identifiers", icon: UsersRound },
    { label: "Flight searches", value: number.format(k.flightSearches), foot: "Distinct flight searches", icon: Plane },
    { label: "Hotel searches", value: number.format(k.hotelSearches), foot: "Distinct hotel searches", icon: BedDouble },
    { label: "Search engagement", value: formatRate(k.engagementRate), foot: k.searchesViewed + " searches reached visible results", icon: MousePointer2 },
    { label: "Booking initiation rate", value: formatRate(k.initiationRate), foot: k.initialReviews + " checkout starts", icon: ShoppingBag },
    { label: "Booking completion rate", value: formatRate(k.completionRate), foot: k.completed + (mode === "demo" ? " demo completions" : " recorded completions"), icon: ChartNoAxesCombined },
    { label: "Booking abandonment rate", value: formatRate(k.abandonmentRate), foot: k.abandoned + " explicit exits", icon: ArrowDown },
    { label: "Average conversation length", value: k.avgMessages === null ? "—" : number.format(k.avgMessages), foot: "User messages per started chat", icon: MessageSquare },
  ] : [];

  return <main className={ui.shell}>
    <header className={ui.topbar}>
      <div className={ui.brand}><span className={ui.brandIcon}><Activity size={19}/></span><strong>MylzAI</strong><span>Analytics</span></div>
      {data && <button className={ui.secondary} type="button" onClick={lock}><LockKeyhole size={15}/> Lock report</button>}
    </header>
    <div className={ui.content} aria-busy={busy}>
      <header className={ui.hero}>
        <div><h1>Analytics overview</h1><p>Search activity, traveller behaviour and booking conversion.</p></div>
        {data && <div className={ui.segment} role="group" aria-label="Data source">
          <button type="button" aria-pressed={mode === "live"} onClick={() => setMode("live")}>Live</button>
          <button type="button" aria-pressed={mode === "demo"} onClick={() => setMode("demo")}>Preview</button>
        </div>}
      </header>
      {error && <div className={ui.alert} role="alert"><CircleAlert size={18}/>{error}</div>}
      {!data ? <form className={ui.gate} onSubmit={event => { event.preventDefault(); if (access.trim()) void load(range, access.trim()); }}>
        <span className={ui.lockIcon}><LockKeyhole size={24}/></span>
        <h2>Unlock analytics</h2>
        <p>Enter the report token to view GoMylz activity.</p>
        <label htmlFor="report-token">Report token</label>
        <input id="report-token" autoComplete="off" type="password" value={access} onChange={event => setAccess(event.target.value)} required/>
        <button className={ui.primary} disabled={busy || !access.trim()}>{busy ? "Loading report…" : "View report"} <ArrowRight size={16}/></button>
      </form> : <>
        <form className={ui.toolbar} onSubmit={event => { event.preventDefault(); void load(range, token.current); }}>
          <div className={ui.filterLabel}><CalendarDays size={18}/><span>{dateLabel.format(new Date(applied.from))} – {dateLabel.format(new Date(applied.to))} <small>UTC</small></span></div>
          <div className={ui.dateFields}>
            <label>From<input type="date" required min={earliest} max={range.to} value={range.from} onChange={event => setRange(previous => ({ ...previous, from: event.target.value }))}/></label>
            <label>To<input type="date" required min={range.from} max={latest} value={range.to} onChange={event => setRange(previous => ({ ...previous, to: event.target.value }))}/></label>
            <button className={ui.primary} disabled={busy}>{busy ? "Loading…" : "Apply dates"}</button>
          </div>
        </form>
        <p className={ui.sourceNote} role="status">{mode === "demo" ? "Preview activity · demo checkouts and sample inventory" : "Live activity · excludes preview searches and demo checkouts"}</p>
        {k?.uniqueUsers === 0 && <div className={ui.emptyNotice}><ChartNoAxesCombined size={20}/><div><strong>No {mode === "live" ? "live" : "preview"} events recorded</strong><p>Try another date range or switch data sources.</p></div></div>}
        <section className={ui.kpis} aria-label="Summary metrics">
          {metrics.map(({ label, value, foot, icon: Icon }) => <article className={ui.kpi} key={label}>
            <div><h2>{label}</h2><Icon size={16} aria-hidden="true"/></div>
            <strong>{value}</strong><p>{foot}</p>
          </article>)}
        </section>
        {report && <>
          <div className={ui.overview}><TrendChart rows={rows} total={report.searchCount}/><BookingFunnel report={report}/></div>
          <div className={ui.sectionTitle}><Globe2 size={20}/><h2>Traveller behaviour</h2></div>
          <div className={ui.details}>
            <RankedPanel heading="Popular destinations" detail="Distinct searches for each destination." rows={report.destinations} label={city}/>
            <RankedPanel heading="Travel intents" detail="Conversations tagged with each intent." rows={report.intents}/>
            <RankedPanel heading="Budget distribution" detail="Recorded budget bands in GBP." rows={report.budgets} label={budgetLabel}/>
            <RankedPanel heading="Most selected filters" detail="Recorded filter applications." rows={report.filters} label={scoped}/>
            <RankedPanel heading="Frequently viewed options" detail="Views grouped by destination and option characteristics." rows={report.optionViews} label={optionLabel}/>
            <RankedPanel heading="Common booking errors" detail="Booking errors grouped by product and reason." rows={report.bookingErrors} label={scoped}/>
            <RankedPanel heading="Conversation drop-offs" detail="Last stage after 30 minutes without activity." rows={report.inactiveAt} label={key => STAGE_LABELS[key as keyof typeof STAGE_LABELS] ?? title(key)}/>
            <RankedPanel heading="Checkout drop-offs" detail="Explicit exits and inactive reviews grouped by step." rows={report.bookingDropOffs}/>
          </div>
          <section className={ui.panel} id="daily-activity">
            <div className={ui.panelHead}><div><h2>Daily activity</h2><p className={ui.description}>Search and interaction counts by UTC date.</p></div><Clock3 size={18} aria-hidden="true"/></div>
            <div className={ui.tableScroll} tabIndex={0} role="region" aria-label="Daily search and interaction counts"><table className={ui.activity}>
              <thead><tr>{["Date", "Chats", "Messages", "Flights", "Stays", "Results viewed", "Booking starts", "Completions"].map(heading => <th key={heading} scope="col">{heading}</th>)}</tr></thead>
              <tbody>{rows.map(row => <tr key={row.date}>
                <th scope="row">{dateLabel.format(new Date(row.date))}</th>
                {[row.conversations, row.messages, row.flights, row.hotels, row.views, row.bookings, row.completions].map((value, index) => <td key={index}>{number.format(value)}</td>)}
              </tr>)}</tbody>
            </table></div>
          </section>
        </>}
      </>}
    </div>
  </main>;
}
