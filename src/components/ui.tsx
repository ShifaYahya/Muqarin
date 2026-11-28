import clsx from "clsx";
import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

export const cx = clsx;

type BtnVariant = "primary" | "quiet" | "ghost" | "danger" | "saffron";
const BTN: Record<BtnVariant, string> = {
  primary: "bg-brand text-white hover:bg-brand-deep shadow-[0_1px_0_rgb(0_0_0/0.08)]",
  quiet: "bg-surface text-ink border border-line hover:border-brand/50 hover:text-brand-deep",
  ghost: "text-muted hover:text-ink hover:bg-sage",
  danger: "text-rose-deep hover:bg-rose-soft",
  saffron: "bg-saffron text-ink hover:brightness-95",
};
export function btn(variant: BtnVariant = "primary", size: "sm" | "md" = "md") {
  return cx(
    "inline-flex items-center justify-center gap-2 rounded-[var(--radius-ctl)] font-medium transition-colors disabled:opacity-50 disabled:pointer-events-none whitespace-nowrap",
    size === "sm" ? "h-8 px-3 text-[0.82rem]" : "h-10 px-4 text-[0.9rem]",
    BTN[variant]
  );
}
export function Button({ variant = "primary", size = "md", className, ...p }: ComponentProps<"button"> & { variant?: BtnVariant; size?: "sm" | "md" }) {
  return <button {...p} className={cx(btn(variant, size), className)} />;
}
export function LinkButton({ variant = "primary", size = "md", className, ...p }: ComponentProps<typeof Link> & { variant?: BtnVariant; size?: "sm" | "md" }) {
  return <Link {...p} className={cx(btn(variant, size), className)} />;
}

export function Panel({ className, children, pad = true }: { className?: string; children: ReactNode; pad?: boolean }) {
  return <section className={cx("bg-surface rounded-[var(--radius-panel)] border border-line/70 shadow-[var(--shadow-lift)]", pad && "p-5 md:p-6", className)}>{children}</section>;
}

export function PageHeader({ title, hint, actions }: { title: string; hint?: string; actions?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4 mb-6">
      <div className="max-w-2xl">
        <h1 className="font-display text-[1.9rem] leading-tight text-ink">{title}</h1>
        {hint && <p className="text-muted mt-1.5 text-[0.95rem] leading-relaxed">{hint}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

export function Field({ label, hint, children, className }: { label: string; hint?: string; children: ReactNode; className?: string }) {
  return (
    <label className={cx("block", className)}>
      <span className="block text-[0.82rem] text-muted mb-1.5">{label}</span>
      {children}
      {hint && <span className="block text-[0.78rem] text-faint mt-1">{hint}</span>}
    </label>
  );
}

export function Empty({ text, action }: { text: string; action?: ReactNode }) {
  return (
    <div className="text-center py-14 px-6">
      <svg viewBox="0 0 120 70" className="w-28 mx-auto mb-4 text-sage-2" aria-hidden>
        <path d="M60 8v50M24 18h72" stroke="currentColor" strokeWidth="4" strokeLinecap="round" fill="none" />
        <path d="M14 40l10-22 10 22a10 10 0 0 1-20 0zM86 40l10-22 10 22a10 10 0 0 1-20 0z" fill="currentColor" />
        <path d="M44 62h32" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
      </svg>
      <p className="text-muted max-w-md mx-auto leading-relaxed">{text}</p>
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  );
}

const STATUS: Record<string, string> = {
  draft: "bg-sage text-muted",
  pending: "bg-saffron-soft text-saffron-deep",
  approved: "bg-brand-soft text-brand-deep",
  rejected: "bg-rose-soft text-rose-deep",
  sent: "bg-sky-soft text-[#2f6a8f]",
  delivered: "bg-brand text-white",
  cancelled: "bg-sage text-faint line-through",
};
export function StatusPill({ status, label }: { status: string; label: string }) {
  return <span className={cx("inline-flex items-center rounded-full px-2.5 py-0.5 text-[0.78rem] font-medium whitespace-nowrap", STATUS[status] || STATUS.draft)}>{label}</span>;
}
export function Pill({ tone = "sage", children }: { tone?: "sage" | "saffron" | "rose" | "brand" | "lavender" | "sky"; children: ReactNode }) {
  const tones = {
    sage: "bg-sage text-muted",
    saffron: "bg-saffron-soft text-saffron-deep",
    rose: "bg-rose-soft text-rose-deep",
    brand: "bg-brand-soft text-brand-deep",
    lavender: "bg-lavender-soft text-[#5a52a8]",
    sky: "bg-sky-soft text-[#2f6a8f]",
  };
  return <span className={cx("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[0.78rem] font-medium whitespace-nowrap", tones[tone])}>{children}</span>;
}

export function Stars({ value }: { value: number | null }) {
  if (value == null) return <span className="text-faint">—</span>;
  return (
    <span className="inline-flex items-center gap-1 tnum" aria-label={`${value} / 5`}>
      <svg viewBox="0 0 20 20" className="w-3.5 h-3.5 text-saffron" fill="currentColor" aria-hidden><path d="M10 1.5l2.6 5.6 6 .7-4.5 4.1 1.2 6-5.3-3-5.3 3 1.2-6L1.4 7.8l6-.7z" /></svg>
      {value.toFixed(1)}
    </span>
  );
}

/** Where a price sits between the min and max of its row: the scale motif. */
export function PriceBar({ value, min, max }: { value: number; min: number; max: number }) {
  const pos = max > min ? (value - min) / (max - min) : 0;
  return (
    <span className="relative block h-1 w-full rounded-full bg-sage mt-1.5" aria-hidden>
      <span className="absolute top-1/2 -translate-y-1/2 h-2.5 w-2.5 rounded-full border-2 border-surface"
        style={{ insetInlineStart: `calc(${pos * 100}% - 5px)`, background: pos < 0.001 ? "var(--color-saffron)" : pos > 0.66 ? "var(--color-rose)" : "var(--color-lavender)" }} />
    </span>
  );
}
