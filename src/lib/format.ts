import type { Locale } from "./dict";

export const toNum = (v: unknown) => (v == null || v === "" ? 0 : Number(v));

export function money(v: unknown, locale: Locale, currency = "SAR", digits = 2) {
  return new Intl.NumberFormat(locale === "ar" ? "ar-SA-u-nu-latn" : "en-US", {
    style: "currency", currency, minimumFractionDigits: digits, maximumFractionDigits: digits,
  }).format(toNum(v));
}
export function num(v: unknown, locale: Locale, digits = 2) {
  return new Intl.NumberFormat(locale === "ar" ? "ar-SA-u-nu-latn" : "en-US", { maximumFractionDigits: digits }).format(toNum(v));
}
export function pct(v: number, locale: Locale) {
  return new Intl.NumberFormat(locale === "ar" ? "ar-SA-u-nu-latn" : "en-US", { style: "percent", maximumFractionDigits: 1, signDisplay: "exceptZero" }).format(v);
}
export function day(v: unknown, locale: Locale, opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" }) {
  if (!v) return "—";
  const d = typeof v === "string" ? new Date(v.length === 10 ? v + "T00:00:00" : v) : (v as Date);
  return new Intl.DateTimeFormat(locale === "ar" ? "ar-SA-u-ca-gregory-nu-latn" : "en-GB", opts).format(d);
}
export const isoDay = (d: Date = new Date()) => d.toISOString().slice(0, 10);
export const itemName = (it: { name_ar: string; name_en?: string | null }, locale: Locale) =>
  locale === "en" && it.name_en ? it.name_en : it.name_ar;
export const waLink = (phone: string | null, text?: string) =>
  phone ? `https://wa.me/${phone.replace(/\D/g, "")}${text ? `?text=${encodeURIComponent(text)}` : ""}` : null;
