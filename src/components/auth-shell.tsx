import Link from "next/link";
import { Wordmark } from "./brand";
import { demoLoginAction } from "@/app/actions";
import type { Dict } from "@/lib/dict";

export function AuthShell({ title, t, children }: { title: string; t: Dict; children: React.ReactNode }) {
  return (
    <div className="min-h-dvh grid place-items-center px-4 py-10">
      <div className="w-full max-w-[420px]">
        <Link href="/" className="flex justify-center mb-8"><Wordmark size="lg" /></Link>
        <div className="bg-surface rounded-[var(--radius-panel)] border border-line/70 shadow-[var(--shadow-lift)] p-6 md:p-8">
          <h1 className="font-display text-2xl mb-6">{title}</h1>
          {children}
        </div>
        <form action={demoLoginAction} className="mt-5 text-center">
          <input type="hidden" name="role" value="admin" />
          <button className="text-[0.9rem] text-brand-deep hover:underline">{t.tryDemo}</button>
        </form>
      </div>
    </div>
  );
}
