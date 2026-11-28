"use client";

import { useActionState, useEffect, useRef, useState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { useT } from "./i18n";
import { btn, cx } from "./ui";
import type { Dict } from "@/lib/dict";

type Result = { ok?: boolean; error?: string; message?: string };

export function Sheet({ trigger, title, children, triggerClass }: {
  trigger: ReactNode; title: string; triggerClass?: string; children: (close: () => void) => ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const close = () => { ref.current?.close(); setOpen(false); };
  return (
    <>
      <button type="button" className={triggerClass ?? btn("primary")} onClick={() => { setOpen(true); requestAnimationFrame(() => ref.current?.showModal()); }}>
        {trigger}
      </button>
      <dialog ref={ref} className="sheet" onClose={() => setOpen(false)} onClick={(e) => e.target === ref.current && close()}>
        <div className="p-6">
          <div className="flex items-center justify-between mb-5">
            <h2 className="font-display text-xl">{title}</h2>
            <button type="button" onClick={close} className={btn("ghost", "sm")} aria-label="Close">✕</button>
          </div>
          {open && children(close)}
        </div>
      </dialog>
    </>
  );
}

export function Submit({ children, variant = "primary", className }: { children: ReactNode; variant?: "primary" | "quiet" | "saffron" | "danger"; className?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={cx(btn(variant), className)}>
      {pending && <span className="h-3.5 w-3.5 rounded-full border-2 border-current border-t-transparent animate-spin" aria-hidden />}
      {children}
    </button>
  );
}

/** A form bound to a server action returning {ok,error}. Calls onDone on success. */
export function ActionForm({ action, children, onDone, className, toast }: {
  action: (s: Result, fd: FormData) => Promise<Result>; children: ReactNode; onDone?: () => void; className?: string; toast?: string;
}) {
  const { t } = useT();
  const [state, formAction] = useActionState(action, {});
  const [flash, setFlash] = useState<string | null>(null);
  useEffect(() => {
    if (state.ok) {
      onDone?.();
      if (toast) { setFlash(toast); const id = setTimeout(() => setFlash(null), 2600); return () => clearTimeout(id); }
    }
  }, [state]); // eslint-disable-line react-hooks/exhaustive-deps
  const err = state.error ? (t[state.error as keyof Dict] as string) || state.error : null;
  return (
    <form action={formAction} className={className}>
      {children}
      {err && <p role="alert" className="mt-3 text-[0.88rem] text-rose-deep bg-rose-soft rounded-[var(--radius-ctl)] px-3 py-2">{err}</p>}
      {flash && <Toast text={flash} />}
    </form>
  );
}

export function Toast({ text }: { text: string }) {
  return (
    <div role="status" className="toast-in fixed bottom-6 inset-x-0 mx-auto w-fit z-50 bg-ink text-mist rounded-full px-5 py-2.5 text-sm shadow-[var(--shadow-pop)] flex items-center gap-2">
      <span className="h-2 w-2 rounded-full bg-saffron" aria-hidden />
      {text}
    </div>
  );
}

export function ConfirmButton({ children, message, className }: { children: ReactNode; message: string; className?: string }) {
  return (
    <button type="submit" className={className ?? btn("danger", "sm")} onClick={(e) => { if (!confirm(message)) e.preventDefault(); }}>
      {children}
    </button>
  );
}
