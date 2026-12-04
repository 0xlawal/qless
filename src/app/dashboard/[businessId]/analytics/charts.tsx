"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { AnalyticsData } from "./actions";

const ACCENT = "var(--color-accent)";
const SUCCESS = "var(--color-success)";
const DANGER = "var(--color-danger)";
const WARNING = "var(--color-warning)";
const LINE = "var(--color-line)";
const TICK = "var(--color-ink-muted)";

function Card({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-line bg-surface p-5">
      <h2 className="font-semibold">{title}</h2>
      {hint && <p className="mt-0.5 text-xs text-ink-muted">{hint}</p>}
      <div className="mt-4 h-64">{children}</div>
    </section>
  );
}

export function AnalyticsCharts({ data }: { data: AnalyticsData }) {
  const activeHours = data.peakHours.filter((h) => h.arrivals > 0);
  // Keep context: if sparse, show the 6am–10pm window anyway.
  const hoursToShow =
    activeHours.length > 0
      ? data.peakHours.slice(
          Math.max(0, data.peakHours.findIndex((h) => h.arrivals > 0) - 1),
          data.peakHours.findLastIndex((h) => h.arrivals > 0) + 2,
        )
      : data.peakHours.slice(6, 22);

  return (
    <div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: "Served (14d)", value: String(data.totals.served) },
          {
            label: "Avg wait",
            value:
              data.totals.avgWaitMin == null
                ? "—"
                : `~${data.totals.avgWaitMin}m`,
          },
          { label: "Cancelled", value: String(data.totals.cancelled) },
          { label: "Skipped", value: String(data.totals.skipped) },
        ].map((s) => (
          <div
            key={s.label}
            className="rounded-2xl border border-line bg-surface p-5"
          >
            <p className="text-sm text-ink-muted">{s.label}</p>
            <p className="mt-1 text-3xl font-bold">{s.value}</p>
          </div>
        ))}
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card title="Daily volume" hint="Customers served per day, last 14 days">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data.days}>
              <CartesianGrid stroke={LINE} vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 11, fill: TICK }} interval="preserveStartEnd" />
              <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: TICK }} width={32} />
              <Tooltip contentStyle={{ backgroundColor: "var(--color-surface)", border: "1px solid var(--color-line)", borderRadius: 8, color: "var(--color-ink)" }} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="served" name="Served" fill={ACCENT} radius={[4, 4, 0, 0]} />
              <Bar dataKey="cancelled" name="Cancelled" fill={DANGER} radius={[4, 4, 0, 0]} />
              <Bar dataKey="skipped" name="Skipped" fill={WARNING} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Card>

        <Card title="Average wait" hint="Join → called, minutes per day">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data.days}>
              <CartesianGrid stroke={LINE} vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 11, fill: TICK }} interval="preserveStartEnd" />
              <YAxis tick={{ fontSize: 11, fill: TICK }} width={32} />
              <Tooltip contentStyle={{ backgroundColor: "var(--color-surface)", border: "1px solid var(--color-line)", borderRadius: 8, color: "var(--color-ink)" }} />
              <Line
                type="monotone"
                dataKey="avgWaitMin"
                name="Avg wait (min)"
                stroke={ACCENT}
                strokeWidth={2}
                dot={{ r: 3 }}
                connectNulls
              />
            </LineChart>
          </ResponsiveContainer>
        </Card>

        <Card title="Arrivals by hour" hint="When customers join (UTC, last 14 days)">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={hoursToShow}>
              <CartesianGrid stroke={LINE} vertical={false} />
              <XAxis dataKey="hour" tick={{ fontSize: 11, fill: TICK }} interval="preserveStartEnd" />
              <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: TICK }} width={32} />
              <Tooltip contentStyle={{ backgroundColor: "var(--color-surface)", border: "1px solid var(--color-line)", borderRadius: 8, color: "var(--color-ink)" }} />
              <Bar dataKey="arrivals" name="Arrivals" fill={SUCCESS} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Card>

        <Card title="Services" hint="Completions and average service time">
          {data.services.length === 0 ? (
            <p className="text-sm text-ink-muted">
              No completed services in the last 14 days yet.
            </p>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.services} layout="vertical">
                <CartesianGrid stroke={LINE} horizontal={false} />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: TICK }} />
                <YAxis
                  type="category"
                  dataKey="name"
                  tick={{ fontSize: 11, fill: TICK }}
                  width={110}
                />
                <Tooltip contentStyle={{ backgroundColor: "var(--color-surface)", border: "1px solid var(--color-line)", borderRadius: 8, color: "var(--color-ink)" }} />
                <Bar dataKey="count" name="Completed" radius={[0, 4, 4, 0]}>
                  {data.services.map((_, i) => (
                    <Cell
                      key={i}
                      fill={[ACCENT, SUCCESS, WARNING, DANGER][i % 4]}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </Card>
      </div>

      {data.services.some((s) => s.avgServiceMin != null) && (
        <div className="mt-4 rounded-2xl border border-line bg-surface p-5">
          <h2 className="font-semibold">Average service time</h2>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {data.services
              .filter((s) => s.avgServiceMin != null)
              .map((s) => (
                <li key={s.name} className="flex justify-between text-sm">
                  <span>{s.name}</span>
                  <span className="font-semibold">~{s.avgServiceMin} min</span>
                </li>
              ))}
          </ul>
        </div>
      )}
    </div>
  );
}
