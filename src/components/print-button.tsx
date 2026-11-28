"use client";
import { useEffect } from "react";
export function PrintButton({ label, auto }: { label: string; auto?: boolean }) {
  useEffect(() => { if (auto) { const id = setTimeout(() => window.print(), 600); return () => clearTimeout(id); } }, [auto]);
  return <button onClick={() => window.print()} className="no-print fixed bottom-6 end-6 h-11 px-5 rounded-xl bg-brand text-white shadow-lg">{label}</button>;
}
