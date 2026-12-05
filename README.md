# SafeAI Service Health

A ten-minute operations review of eight services. Open the dashboard to see which service's error rate rose most, then use the service selector to inspect its latency and cost alongside reliability.

## Run locally

Use Node.js 22.18 or newer. Install dependencies with `npm ci`, then run **`npm run dev`** and open http://localhost:3000. No credentials or external data services are needed. Run `npm test` for the October 19 regression test, or `npm run build` for a production build and TypeScript check.

## How it works

1. `data/service-usage.json` holds the supplied daily counts and measurements. Each row identifies the date, service and region.
2. `lib/usage.ts` removes exact duplicates, handles ambiguous records, and calculates summaries for the selected interval. The default summarizes October 24–30.
3. `app/api/usage/route.ts` serves the fleet summary and eight service summaries at `GET /api/usage`.
4. `app/page.tsx` fetches that small report once. The selector chooses which summary and rows to display. Investigation priorities rank services separately by increases in error rate, latency and unit cost. Each finding suggests a follow-up check.

## Metrics

| Metric                  | Calculation                                                                                                                                                                                 |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Error rate              | Total errors divided by total requests, expressed as a percentage. The change between the first and last days is in percentage points.                                                      |
| P95 latency             | The reported time in milliseconds within which approximately 95% of requests finished. Ranges show the median daily p95. The fleet card names the service with the largest relative change. |
| Cost per 1,000 requests | Sum of valid USD costs divided by requests from those same rows, multiplied by 1,000.                                                                                                       |

Latency and unit cost changes are percentages relative to the first day. A zero denominator or missing observation displays as a dash.

## Data decisions

Of 241 input rows, 239 are usable service-days. An exact October 12 payments duplicate counts once. October 19 contains both payments-api and Payments-API in the same region with different measurements. The report excludes the ambiguous mixed-case row and leaves the gateway gap visible in the coverage notes. Two null latency readings and the negative search cost are omitted only from their respective calculations. The latest comparison window has full coverage.

With more time I would add per-metric sample counts so reviewers can see exactly how many valid readings contributed to each comparison.

## Reviewing history

The dashboard opens on the latest seven days (October 24–30). Edit **Start date** and **End date** directly. Error rate and unit cost pool valid rows across the interval. Latency uses each service’s median available daily p95. Changes compare the last day with the first day inside the selected interval. A one-day interval shows that day’s readings alone. The trend shows daily points within the range. Selecting a point opens its single-day review.
