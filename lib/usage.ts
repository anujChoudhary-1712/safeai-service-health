export type Row = {
  date: string;
  service: string;
  region: string;
  requests: number;
  errors: number;
  p95_ms: number | null;
  cost_usd: number | null;
};
export function clean(input: Row[]) {
  const seen = new Set<string>();
  const rows: Row[] = [];
  let duplicates = 0,
    unresolved = 0;
  for (const r of input) {
    const key = JSON.stringify([
      r.date,
      r.service,
      r.region,
      r.requests,
      r.errors,
      r.p95_ms,
      r.cost_usd,
    ]);
    if (seen.has(key)) {
      duplicates++;
      continue;
    }
    seen.add(key);
    if (
      r.service !== r.service.toLowerCase() &&
      input.some(
        (s) =>
          s.date === r.date &&
          s.region === r.region &&
          s.service === r.service.toLowerCase(),
      )
    ) {
      unresolved++;
      continue;
    }
    rows.push({
      ...r,
      p95_ms: valid(r.p95_ms) ? r.p95_ms : null,
      cost_usd: valid(r.cost_usd) ? r.cost_usd : null,
    });
  }
  return { rows, duplicates, unresolved };
}
function valid(n: unknown): n is number {
  return typeof n === "number" && Number.isFinite(n) && n >= 0;
}
function ratio(rows: Row[], field: "errors" | "cost_usd", scale: number) {
  let value = 0,
    requests = 0;
  for (const r of rows) {
    const n = r[field];
    if (
      !valid(n) ||
      !valid(r.requests) ||
      (field === "errors" && n > r.requests)
    )
      continue;
    value += n;
    requests += r.requests;
  }
  return requests ? (value / requests) * scale : null;
}
function median(rows: Row[]) {
  const ns = rows
    .map((r) => r.p95_ms)
    .filter(valid)
    .sort((a, b) => a - b);
  const i = Math.floor(ns.length / 2);
  return ns.length ? (ns[i] + ns[Math.floor((ns.length - 1) / 2)]) / 2 : null;
}
export function change(
  now: number | null,
  base: number | null,
  relative = true,
) {
  if (now === null || base === null || (relative && !base)) return null;
  return relative ? ((now - base) / base) * 100 : now - base;
}
export function summarizePeriod(rows: Row[], first: string, date: string) {
  const length = (Date.parse(date) - Date.parse(first)) / 86400000 + 1;
  function summarize(service?: string) {
    const scope = rows.filter((r) => !service || r.service === service);
    const period = scope.filter((r) => r.date >= first && r.date <= date);
    const opening = period.filter((r) => r.date === first);
    const closing = first === date ? [] : period.filter((r) => r.date === date);
    const error = ratio(period, "errors", 100),
      cost = ratio(period, "cost_usd", 1000);
    const latency = service ? median(period) : null;
    return {
      service: service ?? "All services",
      hasReading: period.length > 0,

      error,
      cost,
      latency,
      errorDelta: change(
        ratio(closing, "errors", 100),
        ratio(opening, "errors", 100),
        false,
      ),
      costDelta: change(
        ratio(closing, "cost_usd", 1000),
        ratio(opening, "cost_usd", 1000),
      ),
      latencyDelta: change(median(closing), median(opening)),
    };
  }
  const services = [...new Set(rows.map((r) => r.service))]
    .sort()
    .map(summarize);
  return {
    date,
    length,
    services,
    fleet: summarize(),
  };
}
export function report(input: Row[]) {
  const { rows, duplicates, unresolved } = clean(input);
  const dates = [...new Set(rows.map((r) => r.date))].sort();
  const history = dates.map((date) => summarizePeriod(rows, date, date));
  return {
    ...history.at(-1)!,
    history,
    rows,
    duplicates,
    unresolved,
    missingLatency: rows.filter((r) => r.p95_ms === null).length,
    missingCost: rows.filter((r) => r.cost_usd === null).length,
  };
}
export type Report = ReturnType<typeof report>;
