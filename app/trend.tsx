import { useEffect, useRef, useState } from "react";
import type { Report } from "../lib/usage";

const labels = {
  error: "Error rate",
  latency: "P95 latency",
  cost: "Unit cost",
};
type Metric = keyof typeof labels;

export default function Trend({
  history,
  service,
  latencyService,
  date,
  select,
}: {
  history: Report["history"];
  service: string;
  latencyService: string;
  date: string;
  select: (date: string) => void;
}) {
  const [metric, setMetric] = useState<Metric>("error");
  const [hovered, setHovered] = useState<string | null>(null);
  const container = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(800);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) =>
      setWidth(entry.contentRect.width),
    );
    if (container.current) observer.observe(container.current);
    return () => observer.disconnect();
  }, []);
  const scope = service || (metric === "latency" ? latencyService : "");
  const points = history.map((day) => ({
    date: day.date,
    value: (day.services.find((s) => s.service === scope) ?? day.fleet)[metric],
  }));
  const max = Math.max(...points.map((p) => p.value ?? 0), 0.001);
  const format = (v: number) =>
    metric === "cost"
      ? "$" + v.toFixed(3)
      : metric === "latency"
        ? Math.round(v) + " ms"
        : v.toFixed(2) + "%";
  const step = (width - 84) / Math.max(1, points.length - 1);
  const x = (i: number) => 60 + i * step;
  const y = (v: number) => 145 - (125 * v) / max;
  const path = points
    .map((p, i) =>
      p.value === null
        ? ""
        : (i === 0 || points[i - 1].value === null ? "M" : "L") +
          x(i) +
          " " +
          y(p.value),
    )
    .join(" ");
  const current = points.find((p) => p.date === date)!;
  const activeIndex = points.findIndex((p) => p.date === (hovered ?? date));
  const active = points[activeIndex] ?? current;
  const labelX = Math.max(62, Math.min(width - 62, x(activeIndex)));
  const labelY = Math.max(12, y(active.value ?? 0) - 16);
  return (
    <section className="table trend-card">
      <div className="trend-head">
        <h2>Performance trends</h2>
        <div className="metric-tabs" aria-label="Trend metric">
          {(Object.keys(labels) as Metric[]).map((m) => (
            <button
              aria-pressed={m === metric}
              key={m}
              onClick={() => setMetric(m)}
            >
              {labels[m]}
            </button>
          ))}
        </div>
      </div>
      <p>
        {scope || "All services"} · {date} ·{" "}
        <b>{current.value === null ? "No reading" : format(current.value)}</b>
        {metric === "cost" && " per 1,000 requests"}
      </p>
      <div ref={container} className="trend-plot">
        <svg
          className="trend"
          viewBox={`0 0 ${width} 175`}
          aria-label={
            labels[metric] + " by day for " + (scope || "all services")
          }
        >
          {[0, max / 2, max].map((v) => (
            <g key={v}>
              <line
                x1="60"
                x2={width - 24}
                y1={y(v)}
                y2={y(v)}
                stroke="#dae1d8"
              />
              <text x="52" y={y(v) + 4} textAnchor="end">
                {format(v)}
              </text>
            </g>
          ))}
          <path d={path} fill="none" stroke="#277258" strokeWidth="2.6" />
          {points.map((p, i) => {
            const title =
              p.date +
              " · " +
              (p.value === null ? "No reading" : format(p.value));
            return (
              <g
                key={p.date}
                role="button"
                tabIndex={0}
                aria-label={title}
                aria-pressed={date === p.date}
                onPointerEnter={() => setHovered(p.date)}
                onPointerLeave={() => setHovered(null)}
                onClick={() => select(p.date)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    select(p.date);
                  }
                }}
              >
                <rect
                  x={x(i) - step / 2}
                  y="8"
                  width={step}
                  height="144"
                  fill="transparent"
                />
                {date === p.date && (
                  <line
                    x1={x(i)}
                    x2={x(i)}
                    y1="12"
                    y2="145"
                    stroke="#597764"
                    strokeDasharray="3 4"
                  />
                )}
                {p.value !== null && (
                  <circle
                    cx={x(i)}
                    cy={y(p.value)}
                    r={date === p.date ? 5 : 2.5}
                    fill="#245d47"
                  />
                )}
                {(i === 0 || (i + 1) % (width < 480 ? 10 : 5) === 0) && (
                  <text x={x(i)} y="168" textAnchor="middle">
                    {p.date.slice(5)}
                  </text>
                )}
              </g>
            );
          })}
          {hovered !== null && activeIndex >= 0 && (
            <g
              pointerEvents="none"
              aria-hidden="true"
              transform={`translate(${labelX} ${labelY})`}
            >
              <rect
                x="-60"
                y="-11"
                width="120"
                height="20"
                rx="4"
                fill="#203d31"
              />
              <text textAnchor="middle" y="3" style={{ fill: "white" }}>
                {active.date.slice(5)} ·{" "}
                {active.value === null ? "No reading" : format(active.value)}
              </text>
            </g>
          )}
        </svg>
      </div>
    </section>
  );
}
