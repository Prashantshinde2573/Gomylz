# MylzAI behaviour analytics

The published GoMylz chat uses a deterministic travel intake and sample inventory. Event instrumentation sits in that existing flow and reports demo and live funnels separately. The browser ingestion route always marks events as demo. Phase 4 opens a sample review and never emits a checkout completion from that review. A live booking confirmation will require a verified server-side event from a connected booking provider.

## Enable collection

Use a Node.js 24 runtime and a deployment with writable, durable SQLite storage. Set these server-only environment variables.

| Variable | Value |
|---|---|
| MYLZ_ANALYTICS_DB | Absolute path to the SQLite file in a pre-created private persistent directory |
| MYLZ_ANALYTICS_SECRET | Random secret of 32 characters or more for signing consent cookies |
| MYLZ_ANALYTICS_REPORT_TOKEN | Separate random bearer token of 32 characters or more for aggregate reports |
| MYLZ_ANALYTICS_ORIGIN | Public origin, including scheme and port if relevant, when a reverse proxy changes the request URL |

The demo chat continues without configuration. Open the chat profile and choose **Analytics preferences** to opt in. The browser sends small batches in the background. SQLite is appropriate for a single deployment with persistent storage. For ephemeral or horizontally scaled hosting, use a durable shared datastore adapter before enabling collection. Keep the SQLite file outside public assets and application logs.

## Event and consent storage

On first use the server creates analytics_consent and analytics_event. The server assigns a pseudonymous browser identifier in an HttpOnly signed cookie. The event ledger stores timestamps, event IDs, session and conversation IDs, search and booking IDs where applicable, a mode, and a validated metadata object. Free-form chat, personal and payment fields are excluded. Duplicate event IDs for the same browser are ignored. Turning analytics off stops local collection immediately and requests deletion of that browser's stored events. Data older than 30 days is purged on subsequent database activity. Demo signal history is kept on the opted-in browser and cleared on withdrawal.

Search budget bands are measured in GBP using the demo exchange rates. Card views count after a card enters the viewport or the traveller explicitly opens details. The reports group views by destination, flight cabin and routing, or hotel category. Sample card IDs only identify cards within one search.

## Read the funnel

Request GET /api/analytics/insights?days=7 with the report token in the Authorization bearer header. The response contains separate demo and live aggregates for chat, intent, search, results, selection, booking start and completion. Conversion is the number of matched completed searches divided by initiated flight or hotel searches. Each completion must share its search and booking identifiers with an earlier booking start.

The report also includes destination counts, budget bands, filters, result view cohorts, modifications and errors. A session with no activity for 30 minutes is counted at its last reached funnel stage. Explicit checkout exits and inferred inactive attempts are counted by their last recorded stage. A browser close alone does not mean that the traveller abandoned a booking. Each report is scoped to its requested window so attempts spanning a window boundary may appear incomplete.

Repeated signals require at least three separate searches. Where both direct and connecting options were offered, selecting direct flights repeatedly can prioritise those options. Repeated budget changes or positive hotel filter selections can surface helpful next actions. Active filters are applied before suggestions and behavioural signals do not become account preferences.

Run the analytics and existing booking tests with Node.js 24.

```sh
node --test tests/*.test.mjs
```

## Analytics dashboard

Open /admin/analytics and unlock the report with the same server-configured report token. The browser holds the token for the current page only. The aggregate endpoint requires authorization on every request and does not expose raw event or browser identifiers. Use Live or Preview to select the source. Browser events in this repository enter Preview. Live booking metrics require a verified provider feed.

The date picker uses UTC and includes both selected calendar dates within the last 30 calendar days. Conversation totals count distinct opted-in browser and conversation pairs with a start in the range. Unique active users counts distinct opted-in browser identifiers with an event. Average conversation length counts user messages per started conversation. Search engagement counts searches that reached a nonempty result view. The funnel rolls a conversation up to the highest stage supported by a linked search and booking attempt. Initiation rate uses started conversations as the denominator. Completion and explicit abandonment rates use initiated attempts as the denominator. Inactive reviews are shown separately as checkout drop-offs.
