export function Wordmark({ size = "md" }: { size?: "md" | "lg" }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <svg viewBox="0 0 64 64" className={size === "lg" ? "h-10 w-10" : "h-8 w-8"} aria-hidden>
        <rect width="64" height="64" rx="16" fill="#3a8270" />
        <path d="M32 14v34M18 22h28" stroke="#f2f5f3" strokeWidth="4" strokeLinecap="round" />
        <path d="M12 36l6-14 6 14a6 6 0 0 1-12 0z" fill="#e3a93b" />
        <path d="M40 32l6-10 6 10a6 6 0 0 1-12 0z" fill="#f2f5f3" />
        <path d="M24 50h16" stroke="#f2f5f3" strokeWidth="4" strokeLinecap="round" />
      </svg>
      <span className={size === "lg" ? "font-display text-[1.7rem] leading-none" : "font-display text-[1.35rem] leading-none"}>
        مُقارِن <span className="text-faint text-[0.6em] font-sans font-normal tracking-wide">Muqarin</span>
      </span>
    </span>
  );
}
