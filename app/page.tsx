"use client";
import { useEffect, useState, useRef, useLayoutEffect, useId } from "react";
import Trend from "./trend";
import { summarizePeriod, type Report } from "../lib/usage";
const fmt = (n: number | null, digits: number, unit = "") =>
  n === null ? "—" : n.toFixed(digits) + unit;
const delta = (n: number | null, unit: string) =>
  n === null ? "—" : (n > 0 ? "+" : "") + fmt(n, unit === " pp" ? 2 : 1, unit);
function Tile({
  label,
  value,
  note,
  detail,
  explanation,
}: {
  label: string;
  value: string;
  note: string;
  detail: string;
  explanation: string;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const anchor = useRef<HTMLSpanElement>(null);
  const [above, setAbove] = useState(false);
  const [offset, setOffset] = useState(0);
  useLayoutEffect(() => {
    if (!open || !anchor.current) return;
    function position() {
      const rect = anchor.current!.getBoundingClientRect();
      const limit = document.documentElement.clientWidth;
      const width = Math.min(176, limit - 16);
      setAbove(rect.right + 6 + width > limit - 8);
      setOffset(
        Math.min(
          limit - 8 - width,
          Math.max(8, rect.left + rect.width / 2 - width / 2),
        ) - rect.left,
      );
    }
    position();
    window.addEventListener("resize", position);
    return () => window.removeEventListener("resize", position);
  }, [open]);
  return (
    <article>
      <h2 className="metric-title">
        {label}
        <span
          ref={anchor}
          className="metric-info"
          onMouseEnter={() => setOpen(true)}
          onMouseLeave={() => setOpen(false)}
        >
          <button
            type="button"
            aria-label={`How ${label.toLowerCase()} is calculated`}
            aria-describedby={open ? id : undefined}
            onFocus={() => setOpen(true)}
            onBlur={() => setOpen(false)}
            onClick={() => setOpen(true)}
            onKeyDown={(e) => {
              if (e.key === "Escape") setOpen(false);
            }}
          >
            <span aria-hidden="true">i</span>
          </button>
          {open && (
            <span
              id={id}
              className={above ? "metric-help above" : "metric-help"}
              style={above ? { left: offset } : undefined}
              role="tooltip"
            >
              {explanation}
            </span>
          )}
        </span>
      </h2>
      <strong>{value}</strong>
      <small>{detail}</small>
      {note && <footer>{note}</footer>}
    </article>
  );
}
export default function Dashboard() {
  const [report, setData] = useState<Report | null>(null),
    [failed, setFailed] = useState(false);
  const [service, setService] = useState("");
  const [date, setDate] = useState("");
  const [chosenStart, setRangeStart] = useState("");
  useEffect(() => {
    fetch("/api/usage")
      .then((r) => {
        if (!r.ok) throw Error();
        return r.json();
      })
      .then(setData)
      .catch(() => setFailed(true));
  }, []);
  if (!report)
    return (
      <main role="status">
        {failed
          ? "The report could not load. Refresh to try again."
          : "Loading service health…"}
      </main>
    );
  const end = date || report.date;
  const rangeStart =
    chosenStart || (report.history.at(-7) ?? report.history[0]).date;
  const data = summarizePeriod(report.rows, rangeStart, end);
  const multi = rangeStart !== end;
  const changePeriod = ` over ${data.length} days`;
  const selected = data.services.find((r) => r.service === service);
  const totals = selected ?? data.fleet;
  const rows = (selected ? [selected] : [...data.services]).sort(
    (a, b) => (b.errorDelta ?? -Infinity) - (a.errorDelta ?? -Infinity),
  );
  const slow =
    selected ??
    [...rows].sort((a, b) =>
      multi
        ? (b.latencyDelta ?? -Infinity) - (a.latencyDelta ?? -Infinity)
        : (b.latency ?? -Infinity) - (a.latency ?? -Infinity),
    )[0];
  const findings = [
    {
      key: "errorDelta",
      title: "Failures",
      action:
        "Group failed requests by endpoint and error code. If one endpoint accounts for the increase, inspect its logs and recent releases first.",
    },
    {
      key: "latencyDelta",
      title: "Latency",
      action:
        "Inspect slow request traces. Compare time spent in the service with time waiting on dependencies before deciding where to intervene.",
    },
    {
      key: "costDelta",
      title: "Unit cost",
      action:
        "Compare billed compute and storage with request volume. Check for idle capacity or added work per request before resizing resources.",
    },
  ] as const;
  return (
    <>
      <header>
        <div>
          <b className="brand">SafeAI</b>
          <span>Operations</span>
        </div>
      </header>
      <main>
        <section className="heading">
          <div>
            <h1>Service health</h1>
            <p>Monitor service reliability, latency, and cost.</p>
          </div>
          <div className="filters">
            <label>
              Start date
              <input
                className="range-input"
                type="date"
                min={report.history[0].date}
                max={end}
                value={rangeStart}
                onChange={(e) => {
                  if (e.target.validity.valid && e.target.value)
                    setRangeStart(e.target.value);
                }}
              />
            </label>
            <label>
              End date
              <input
                className="range-input"
                type="date"
                min={rangeStart}
                max={report.date}
                value={end}
                onChange={(e) => {
                  if (e.target.validity.valid && e.target.value)
                    setDate(e.target.value);
                }}
              />
            </label>
            <label>
              Service
              <select
                value={service}
                onChange={(e) => setService(e.target.value)}
              >
                <option value="">All services</option>
                {data.services.map((r) => (
                  <option key={r.service}>{r.service}</option>
                ))}
              </select>
            </label>
          </div>
        </section>
        {!totals.hasReading && (
          <p role="status">
            No reading for {service}{" "}
            {multi ? `from ${rangeStart} through ${end}` : `on ${end}`}.
          </p>
        )}
        <div className="cards">
          <Tile
            label="Error rate"
            explanation="Failures ÷ requests × 100. Change is in percentage points between the first and last days."
            value={fmt(totals.error, 2, "%")}
            detail="Share of requests that failed"
            note={
              multi
                ? delta(totals.errorDelta, " pp") + changePeriod
                : ""
            }
          />
          <Tile
            label={
              selected || multi
                ? multi
                  ? "Median daily P95 latency"
                  : "P95 latency"
                : "Highest reported P95 latency"
            }
            explanation="Daily p95 is the time within which 95% of requests finished. Ranges use the median of valid daily p95 readings, with changes measured between the first and last days."
            value={fmt(slow.latency, 0, " ms")}
            detail={slow.service}
            note={
              multi ? delta(slow.latencyDelta, "%") + changePeriod : ""
            }
          />
          <Tile
            label="Cost per 1,000 requests"
            explanation="Valid USD cost ÷ matching requests × 1,000. Change is measured from the first to the last day."
            value={totals.cost === null ? "—" : "$" + fmt(totals.cost, 3)}
            detail="USD per 1,000 requests"
            note={
              multi ? delta(totals.costDelta, "%") + changePeriod : ""
            }
          />
        </div>
        <div className="analysis-grid">
          <section className="table">
            <h2>Investigation priorities</h2>
            {findings.map((f) => {
              const top = [...rows].sort(
                (a, b) => (b[f.key] ?? -Infinity) - (a[f.key] ?? -Infinity),
              )[0];
              const n = top[f.key];
              return n !== null && n > 0 ? (
                <div className="finding" key={f.key}>
                  <b>
                    {f.title} · {top.service}
                  </b>
                  <p>
                    Largest increase in this view:{" "}
                    {delta(n, f.key === "errorDelta" ? " pp" : "%")} from first
                    to last day. {f.action}
                  </p>
                </div>
              ) : null;
            })}
            {!findings.some((f) => rows.some((r) => (r[f.key] ?? 0) > 0)) && (
              <p>
                {!totals.hasReading
                  ? "Check reporting coverage for this service before assessing its health."
                  : !multi
                    ? "Select a second date to see changes within the range."
                    : "No increase among the metrics with comparable readings."}
              </p>
            )}
          </section>
          <Trend
            history={report.history.filter(
              (day) => day.date >= rangeStart && day.date <= end,
            )}
            service={service}
            latencyService={slow.service}
            date={data.date}
            select={(day) => {
              setRangeStart(day);
              setDate(day);
            }}
          />
        </div>
        <section className="table">
          <h2>Service comparison</h2>
          <p>
            {multi
              ? "Ordered by change in error rate from the first to last day."
              : "Service metrics for the selected day."}
          </p>
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  {[
                    "Service",
                    "Error rate",
                    "Change (pp)",
                    "P95 latency",
                    "Latency change",
                    "Cost / 1k",
                    "Cost change",
                  ].map((h) => (
                    <th key={h}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.service}>
                    <th>{r.service}</th>
                    <td data-label="Error rate">{fmt(r.error, 2, "%")}</td>
                    <td data-label="Error change">
                      {delta(r.errorDelta, " pp")}
                    </td>
                    <td data-label="P95 latency">{fmt(r.latency, 0, " ms")}</td>
                    <td data-label="Latency change">
                      {delta(r.latencyDelta, "%")}
                    </td>
                    <td data-label="Cost / 1k">
                      {r.cost === null ? "—" : "$" + fmt(r.cost, 3)}
                    </td>
                    <td data-label="Cost change">{delta(r.costDelta, "%")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        <details>
          <summary>Data coverage and calculation notes</summary>
          <p>
            Each comparison uses the first and last dates selected. Across the
            file, {report.duplicates} duplicate and {report.unresolved}{" "}
            unresolved October 19 record were excluded. Web gateway has no
            reading that day. {report.missingLatency} latency readings and{" "}
            {report.missingCost} cost reading are unavailable.
          </p>
          <p>
            Fleet latency shows the service with the largest percentage change
            between the selected endpoints, or the highest available p95 on a
            single day. Error rate and unit cost use pooled requests. Error-rate
            changes are in percentage points (pp).
          </p>
        </details>
      </main>
    </>
  );
}
