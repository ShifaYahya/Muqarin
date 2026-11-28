import "server-only";
import { cookies } from "next/headers";
import { DICTS, type Locale } from "./dict";

export async function getLocale(): Promise<Locale> {
  const v = (await cookies()).get("lang")?.value;
  return v === "en" ? "en" : "ar";
}
export async function getT() {
  const locale = await getLocale();
  return { t: DICTS[locale], locale };
}
