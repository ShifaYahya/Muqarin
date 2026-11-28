import Link from "next/link";
import { getSession } from "@/lib/auth";
import { getT } from "@/lib/i18n";
import { demoLoginAction, setLocaleAction } from "./actions";
import { Wordmark } from "@/components/brand";
import { btn } from "@/components/ui";

function Slip({ x, lines, best }: { x: number; lines: [string, string][]; best?: boolean }) {
  return (
    <g transform={`translate(${x} 0)`}>
      <rect x="-62" y="0" width="124" height="86" rx="14" fill={best ? "#fcf0d6" : "#ffffff"} stroke={best ? "#e3a93b" : "#d7e1dc"} />
      {lines.map(([a, b], i) => (
        <g key={i} transform={`translate(0 ${24 + i * 22})`} fontFamily="Readex Pro" fontSize="12.5">
          <text x="50" textAnchor="end" fill="#5c6e6e">{a}</text>
          <text x="-50" textAnchor="start" fill={best ? "#9a6a12" : "#1c2a2c"} fontWeight={best ? 600 : 400}>{b}</text>
        </g>
      ))}
    </g>
  );
}

function ScaleHero({ bestLabel }: { bestLabel: string }) {
  return (
    <svg viewBox="0 0 400 330" className="w-full max-w-[460px]" direction="ltr" style={{ direction: "ltr" }} role="img" aria-label="Two supplier quotes on a balance scale; the cheaper one wins">
      <rect x="186" y="70" width="28" height="216" rx="8" fill="#d9e5df" />
      <path d="M140 300 h120 a10 10 0 0 0 -10 -14 h-100 a10 10 0 0 0 -10 14z" fill="#3a8270" />
      <g className="scale-beam">
        <rect x="56" y="64" width="288" height="12" rx="6" fill="#3a8270" />
        <circle cx="200" cy="70" r="14" fill="#275e51" />
        <circle cx="200" cy="70" r="5" fill="#e3a93b" />
      </g>
      <g className="pan-down">
        <path d="M70 76 L34 168 M70 76 L106 168" stroke="#8a9b99" strokeWidth="1.5" />
        <path d="M20 168 h100 a50 18 0 0 1 -100 0z" fill="#e6eee9" stroke="#d7e1dc" />
        <g transform="translate(0 76)"><Slip x={70} best lines={[["طماطم", "4.10"], ["بصل", "2.95"], ["بطاطس", "3.40"]]} /></g>
        <g className="scale-stamp">
          <rect x="94" y="56" width="62" height="26" rx="13" fill="#e3a93b" />
          <text x="125" y="74" textAnchor="middle" fontFamily="Reem Kufi" fontSize="14" fill="#1c2a2c">{bestLabel}</text>
        </g>
      </g>
      <g className="pan-up">
        <path d="M330 76 L294 168 M330 76 L366 168" stroke="#8a9b99" strokeWidth="1.5" />
        <path d="M280 168 h100 a50 18 0 0 1 -100 0z" fill="#e6eee9" stroke="#d7e1dc" />
        <g transform="translate(0 76)"><Slip x={330} lines={[["طماطم", "4.60"], ["بصل", "3.20"], ["بطاطس", "3.55"]]} /></g>
      </g>
    </svg>
  );
}

export default async function Landing() {
  const { t, locale } = await getT();
  const session = await getSession();
  const ar = locale === "ar";
  const roles = [["admin", t.role_admin], ["buyer", t.role_buyer], ["approver", t.role_approver], ["viewer", t.role_viewer]] as const;

  return (
    <div className="min-h-dvh flex flex-col">
      <header className="px-5 md:px-10 py-5 flex items-center justify-between max-w-[1200px] w-full mx-auto">
        <Wordmark />
        <div className="flex items-center gap-2">
          <form action={setLocaleAction}><input type="hidden" name="lang" value={ar ? "en" : "ar"} /><button className={btn("ghost", "sm")}>{t.language}</button></form>
          {session ? <Link href="/app" className={btn("primary", "sm")}>{t.dashboard}</Link>
            : <Link href="/login" className={btn("quiet", "sm")}>{t.login}</Link>}
        </div>
      </header>

      <main className="flex-1">
        <section className="max-w-[1200px] mx-auto px-5 md:px-10 pt-8 md:pt-16 pb-16 grid gap-10 lg:grid-cols-[1.1fr_1fr] items-center">
          <div>
            <h1 className="font-display text-[2.6rem] md:text-[3.6rem] leading-[1.15] text-ink">
              {ar ? "ثلاثة موردين، ثلاثة أسعار على واتساب. اعرف الأوفر في ثوانٍ." : "Three suppliers, three WhatsApp quotes. Know the better deal in seconds."}
            </h1>
            <p className="text-muted text-[1.08rem] leading-[1.9] mt-5 max-w-[34rem]">
              {ar
                ? "الصق رسالة العرض كما وصلتك، وسيستخرج مُقارِن الأصناف والأسعار ويضعها جنباً إلى جنب مع عروض بقية الموردين وتاريخ أسعارهم، ثم يُصدر أمر الشراء بعد الاعتماد."
                : "Paste the quote as it arrived. Muqarin pulls out items and prices, lines them up against every other supplier and their price history, then issues the purchase order once it's approved."}
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <form action={demoLoginAction}><input type="hidden" name="role" value="buyer" /><button className={btn("primary") + " h-12 px-6 text-base"}>{t.tryDemo}</button></form>
              <Link href="/signup" className={btn("quiet") + " h-12 px-6 text-base"}>{t.signup}</Link>
            </div>
            <div className="mt-6 flex flex-wrap items-center gap-2 text-[0.85rem] text-muted">
              <span>{t.demoAs}</span>
              {roles.map(([r, label]) => (
                <form key={r} action={demoLoginAction}><input type="hidden" name="role" value={r} />
                  <button className="rounded-full border border-line bg-surface px-3 py-1 hover:border-brand hover:text-brand-deep transition-colors">{label}</button></form>
              ))}
            </div>
          </div>
          <div className="flex justify-center lg:justify-end"><ScaleHero bestLabel={t.bestPrice} /></div>
        </section>

        <section className="bg-surface border-y border-line">
          <div className="max-w-[1200px] mx-auto px-5 md:px-10 py-14">
            <h2 className="font-display text-[1.7rem] mb-8">{ar ? "من رسالة واتساب إلى أمر شراء معتمد" : "From a WhatsApp message to an approved PO"}</h2>
            <ol className="grid gap-8 md:grid-cols-3">
              {(ar ? [
                ["الصق العرض", "رسائل عربية أو إنجليزية، بأرقام هندية أو عربية. يقرأها نموذج ذكاء اصطناعي مجاني، ويراجعها محلّل مدمج إن تعذّر الاتصال."],
                ["قارن بوضوح", "سعر الوحدة، موعد التوريد، وشروط الدفع لكل مورد في جدول واحد، مع مؤشر يوضح موقع كل سعر بين الأقل والأعلى."],
                ["اعتمد واطلب", "أوامر شراء تلقائية لكل مورد، مسار اعتماد حسب الحد المالي، ونسخة PDF جاهزة للإرسال."],
              ] : [
                ["Paste the quote", "Arabic or English, Eastern or Western digits. A free AI model reads it, with a built-in parser as a fallback."],
                ["Compare clearly", "Unit price, delivery date and payment terms for every supplier in one grid, with a marker showing where each price sits."],
                ["Approve and order", "One PO per supplier, an approval path based on your spending limit, and a PDF ready to send."],
              ]).map(([h, p], i) => (
                <li key={h} className="flex gap-4">
                  <span className="font-display text-[2rem] leading-none text-brand/40 tnum">{i + 1}</span>
                  <div><h3 className="font-medium text-[1.05rem]">{h}</h3><p className="text-muted mt-1.5 leading-[1.8] text-[0.95rem]">{p}</p></div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="max-w-[1200px] mx-auto px-5 md:px-10 py-14 grid gap-6 md:grid-cols-3 text-[0.95rem]">
          {(ar ? [
            ["للمطاعم ومجموعات المطاعم", "خضار، لحوم، مواد جافة، تغليف. أسعار تتغير أسبوعياً وموردون يرسلون على واتساب."],
            ["لمحلات التجزئة", "قارن عروض الموزعين لنفس المنتج، وتابع تواريخ التوريد قبل نفاد المخزون."],
            ["للمقاولين", "حديد، أسمنت، كهرباء. اعرف من رفع سعره، ومن تأخر في التسليم، قبل أن تعتمد الطلب."],
          ] : [
            ["Restaurants & groups", "Produce, meat, dry goods, packaging. Prices change weekly and suppliers quote over WhatsApp."],
            ["Retailers", "Compare distributor offers for the same product and track delivery dates before stock runs out."],
            ["Contractors", "Steel, cement, electrical. See who raised prices and who delivered late before you approve."],
          ]).map(([h, p]) => (
            <div key={h} className="border-s-2 border-sage-2 ps-4"><h3 className="font-medium">{h}</h3><p className="text-muted mt-1 leading-[1.8]">{p}</p></div>
          ))}
        </section>
      </main>

      <footer className="text-center text-faint text-[0.82rem] py-8">© {new Date().getFullYear()} Muqarin · مُقارِن</footer>
    </div>
  );
}
