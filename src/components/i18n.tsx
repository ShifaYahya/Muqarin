"use client";
import { createContext, useContext } from "react";
import type { Dict, Locale } from "@/lib/dict";

const Ctx = createContext<{ t: Dict; locale: Locale } | null>(null);
export function I18nProvider({ locale, dict, children }: { locale: Locale; dict: Dict; children: React.ReactNode }) {
  return <Ctx.Provider value={{ t: dict, locale }}>{children}</Ctx.Provider>;
}
export function useT() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useT outside provider");
  return v;
}
