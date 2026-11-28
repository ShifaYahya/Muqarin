"use client";
import { useRouter } from "next/navigation";
export function ItemPicker({ items, value }: { items: { id: string; label: string }[]; value: string }) {
  const router = useRouter();
  return (
    <select className="ctl min-w-56" value={value} onChange={(e) => router.push(`/app/trends?item=${e.target.value}`)}>
      {items.map((i) => <option key={i.id} value={i.id}>{i.label}</option>)}
    </select>
  );
}
