import { useId } from "react";
import { useReducedMotion } from "framer-motion";
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Line, LineChart,
  Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis
} from "recharts";
import { ChartNoAxesCombined } from "lucide-react";
import { Card } from "../ui/primitives.jsx";
import { cash, number, periodLabel } from "../../features/analytics/dashboard.js";

const colors = Array.from({ length: 8 }, (_, index) => `rgb(var(--chart-grade-${index + 1}))`);
const attendanceColor = "rgb(var(--chart-attendance))";
const feeColor = "rgb(var(--chart-finance))";
const admissionsColor = "rgb(var(--chart-admissions))";
const axis = "rgb(var(--muted-foreground))";
const grid = "rgb(var(--border))";
const tooltip = {
  backgroundColor: "rgb(var(--card))",
  border: "1px solid rgb(var(--border))",
  borderRadius: 12,
  color: "rgb(var(--foreground))",
  boxShadow: "var(--shadow-card)"
};

function NoData() {
  return (
    <div className="grid h-56 place-content-center justify-items-center gap-3 text-sm text-muted-foreground">
      <span className="grid size-11 place-items-center rounded-card bg-muted"><ChartNoAxesCombined size={20} aria-hidden="true" /></span>
      <p>No records in this period.</p>
    </div>
  );
}

function ChartFrame({ title, subtitle, children }) {
  const id = useId();

  return (
    <Card className="workspace-chart h-full min-w-0 p-5 shadow-none sm:p-6">
      <figure aria-labelledby={id}>
        <figcaption className="mb-5">
          <h2 id={id} className="text-lg font-extrabold">{title}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>
        </figcaption>
        {children}
      </figure>
    </Card>
  );
}

function ChartData({ rows, valueKey, format }) {
  return (
    <details className="mt-2 text-xs text-muted-foreground">
      <summary className="w-fit cursor-pointer rounded-sm py-1 font-semibold">View chart data</summary>
      <dl className="mt-2 max-h-48 space-y-1 overflow-y-auto">
        {rows.map((row) => (
          <div key={row.label} className="flex justify-between gap-2 border-b border-border py-1.5">
            <dt>{row.label.length >= 7 ? periodLabel(row.label) : row.label}</dt>
            <dd className="tabular-nums">{format(row[valueKey])}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}

export function SeriesChart({ type, title, subtitle, rows, currency }) {
  const reduceMotion = useReducedMotion();
  const fillId = useId().replace(/[^a-zA-Z0-9]/g, "");
  const barsId = `${fillId}-bars`;
  const Panel = { attendance: AreaChart, fees: BarChart, admissions: LineChart }[type];
  const key = type === "attendance" ? "percentage" : "total";
  const formatter = type === "attendance" ? (value) => `${number(value)}%`
    : type === "fees" ? (value) => cash(value, currency) : number;
  const short = new Intl.NumberFormat(undefined, { notation: "compact", maximumFractionDigits: 1 });

  return (
    <ChartFrame title={title} subtitle={subtitle}>
      {rows.length ? (
        <>
          <div aria-hidden="true" className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0}>
              <Panel data={rows} margin={{ top: 7, right: 6, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id={fillId} x1="0" x2="0" y1="0" y2="1">
                    <stop stopColor="rgb(var(--chart-fill))" stopOpacity={0.34} />
                    <stop offset="100%" stopColor={attendanceColor} stopOpacity={0.01} />
                  </linearGradient>
                  <linearGradient id={barsId} x1="0" x2="0" y1="0" y2="1">
                    <stop stopColor={feeColor} />
                    <stop offset="100%" stopColor="rgb(var(--chart-bar-end))" stopOpacity={0.65} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke={grid} strokeDasharray="4 5" />
                <XAxis dataKey="label" tickFormatter={periodLabel} minTickGap={20} tickLine={false} axisLine={false} tick={{ fill: axis, fontSize: 10 }} />
                <YAxis
                  width={45}
                  domain={type === "attendance" ? [0, 100] : [0, "auto"]}
                  tickFormatter={(value) => type === "fees" ? short.format(value / 100) : formatter(value)}
                  allowDecimals={false}
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: axis, fontSize: 10 }}
                />
                <Tooltip contentStyle={tooltip} labelFormatter={periodLabel} formatter={(value) => [formatter(value), title]} />
                {type === "attendance" && <Area dataKey={key} type="monotone" stroke={attendanceColor} strokeWidth={2.5} fill={`url(#${fillId})`} isAnimationActive={!reduceMotion} />}
                {type === "fees" && <Bar dataKey={key} fill={`url(#${barsId})`} radius={[6, 6, 0, 0]} maxBarSize={42} isAnimationActive={!reduceMotion} />}
                {type === "admissions" && <Line dataKey={key} type="monotone" stroke={admissionsColor} strokeWidth={2.5} dot={{ r: 3 }} isAnimationActive={!reduceMotion} />}
              </Panel>
            </ResponsiveContainer>
          </div>
          <ChartData rows={rows} valueKey={key} format={formatter} />
        </>
      ) : <NoData />}
    </ChartFrame>
  );
}

export function GradeChart({ rows }) {
  const reduceMotion = useReducedMotion();
  const total = rows.reduce((sum, row) => sum + row.total, 0);
  const gradeOrder = ["O", "A+", "A", "B+", "B", "C", "P", "F"];
  const colorFor = (grade) => colors[gradeOrder.indexOf(grade)] ?? colors[0];
  const grades = [...rows].sort((a, b) => gradeOrder.indexOf(a.label) - gradeOrder.indexOf(b.label));

  return (
    <ChartFrame title="Grade distribution" subtitle="Published results in the last three months">
      {total ? (
        <>
          <div aria-hidden="true" className="relative h-48">
            <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0}>
              <PieChart>
                <Pie data={grades} dataKey="total" nameKey="label" innerRadius={54} outerRadius={79} paddingAngle={2} stroke="none" isAnimationActive={!reduceMotion}>
                  {grades.map(({ label }) => <Cell key={label} fill={colorFor(label)} />)}
                </Pie>
                <Tooltip contentStyle={tooltip} formatter={(value, name) => [number(value), `Grade ${name}`]} />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 grid place-content-center text-center">
              <span className="font-heading text-2xl font-extrabold tabular-nums">{number(total)}</span>
              <span className="text-xs text-muted-foreground">Results</span>
            </div>
          </div>
          <ul aria-label="Grade counts" className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs sm:grid-cols-4">
            {grades.map(({ label, total: count }) => (
              <li key={label} className="flex items-center gap-2">
                <span aria-hidden="true" className="size-2 rounded-full" style={{ backgroundColor: colorFor(label) }} />
                <span className="font-semibold">{label}</span>
                <span className="ml-auto tabular-nums text-muted-foreground">{number(count)}</span>
              </li>
            ))}
          </ul>
        </>
      ) : <NoData />}
    </ChartFrame>
  );
}

export function Sparkline({ rows, dataKey }) {
  const reduceMotion = useReducedMotion();
  if (rows.length < 2) return null;

  return (
    <div aria-hidden="true" className="pointer-events-none h-10 w-[74px] shrink-0">
      <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0}>
        <LineChart data={rows.slice(-16)} margin={{ top: 4, right: 1, bottom: 4, left: 1 }}>
          <Line dataKey={dataKey} stroke={attendanceColor} type="monotone" strokeWidth={2} dot={false} isAnimationActive={!reduceMotion} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
