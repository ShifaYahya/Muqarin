"use client";

import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis, Legend } from "recharts";
import { useT } from "./i18n";

export const SERIES = ["#3a8270", "#9c95d9", "#e3a93b", "#6fa6c9", "#c96f6b", "#8aa67a"];
const fmt = (locale: string) => (v: number) =>
  new Intl.NumberFormat(locale === "ar" ? "ar-SA-u-nu-latn" : "en-US", { maximumFractionDigits: v < 100 ? 2 : 0 }).format(v);

const tipStyle = {
  contentStyle: { borderRadius: 12, border: "1px solid #d7e1dc", boxShadow: "0 12px 32px -20px rgba(39,94,81,.5)", fontFamily: "Readex Pro", fontSize: 13 },
  labelStyle: { color: "#5c6e6e", marginBottom: 4 },
};

export function SavingsChart({ data }: { data: { month: string; saved: number; spend: number }[] }) {
  const { locale, t } = useT();
  const f = fmt(locale);
  const label = (m: string) => new Intl.DateTimeFormat(locale === "ar" ? "ar-SA-u-ca-gregory" : "en-GB", { month: "short" }).format(new Date(m + "-01"));
  return (
    <ResponsiveContainer width="100%" height={230}>
      <BarChart data={data} margin={{ top: 8, right: 4, left: 4, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke="#e6eee9" />
        <XAxis dataKey="month" tickFormatter={label} tickLine={false} axisLine={false} tick={{ fill: "#8a9b99", fontSize: 12 }} reversed={locale === "ar"} />
        <YAxis tickFormatter={f} tickLine={false} axisLine={false} tick={{ fill: "#8a9b99", fontSize: 12 }} width={48} orientation={locale === "ar" ? "right" : "left"} />
        <Tooltip {...tipStyle} cursor={{ fill: "#e6eee9" }} labelFormatter={(m) => label(String(m))} formatter={(v) => [f(Number(v)), t.saving]} />
        <Bar dataKey="saved" radius={[8, 8, 3, 3]} maxBarSize={38}>
          {data.map((d, i) => <Cell key={i} fill={i === data.length - 1 ? "#e3a93b" : "#3a8270"} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

export function SupplierSpend({ data }: { data: { name: string; spend: number }[] }) {
  const { locale } = useT();
  const max = Math.max(...data.map((d) => d.spend), 1);
  const f = fmt(locale);
  return (
    <ul className="space-y-3.5">
      {data.map((d, i) => (
        <li key={d.name}>
          <div className="flex justify-between gap-3 text-[0.88rem] mb-1.5">
            <span className="truncate">{d.name}</span>
            <span className="tnum text-muted">{f(d.spend)}</span>
          </div>
          <div className="h-2 rounded-full bg-sage overflow-hidden">
            <div className="h-full rounded-full" style={{ width: `${(d.spend / max) * 100}%`, background: SERIES[i % SERIES.length] }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function PriceLines({ data, series }: { data: Record<string, number | string>[]; series: { key: string; name: string }[] }) {
  const { locale } = useT();
  const f = fmt(locale);
  const label = (d: string) => new Intl.DateTimeFormat(locale === "ar" ? "ar-SA-u-ca-gregory" : "en-GB", { day: "numeric", month: "short" }).format(new Date(d + "T00:00:00"));
  return (
    <ResponsiveContainer width="100%" height={340}>
      <LineChart data={data} margin={{ top: 10, right: 8, left: 8, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke="#e6eee9" />
        <XAxis dataKey="date" tickFormatter={label} tickLine={false} axisLine={false} tick={{ fill: "#8a9b99", fontSize: 12 }} minTickGap={24} reversed={locale === "ar"} />
        <YAxis tickFormatter={f} tickLine={false} axisLine={false} tick={{ fill: "#8a9b99", fontSize: 12 }} width={44} domain={["auto", "auto"]} orientation={locale === "ar" ? "right" : "left"} />
        <Tooltip {...tipStyle} labelFormatter={(d) => label(String(d))} formatter={(v, n) => [f(Number(v)), n]} />
        <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 13, paddingTop: 12 }} />
        {series.map((s, i) => (
          <Line key={s.key} type="monotone" dataKey={s.key} name={s.name} stroke={SERIES[i % SERIES.length]} strokeWidth={2.2}
            dot={{ r: 2.5, strokeWidth: 0, fill: SERIES[i % SERIES.length] }} activeDot={{ r: 5 }} connectNulls />
        ))}
      </LineChart>
    </ResponsiveContainer>
  );
}
