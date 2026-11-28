import type { Metadata, Viewport } from "next";
import "./globals.css";
import { getLocale } from "@/lib/i18n";
import { DICTS } from "@/lib/dict";
import { I18nProvider } from "@/components/i18n";

export const metadata: Metadata = {
  title: "مُقارِن Muqarin · مقارنة عروض الموردين",
  description: "Arabic-first supplier quote comparison and procurement tracker for restaurants, retailers and contractors.",
  icons: { icon: "/icon.svg" },
};
export const viewport: Viewport = { themeColor: "#f2f5f3" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  return (
    <html lang={locale} dir={locale === "ar" ? "rtl" : "ltr"}>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Readex+Pro:wght@300;400;500;600;700&family=Reem+Kufi:wght@500;600;700&display=swap"
        />
      </head>
      <body>
        <I18nProvider locale={locale} dict={DICTS[locale]}>{children}</I18nProvider>
      </body>
    </html>
  );
}
