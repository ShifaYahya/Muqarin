import Link from "next/link";
export default function NotFound() {
  return (
    <div className="min-h-dvh grid place-items-center text-center px-6">
      <div><div className="font-display text-5xl text-brand-deep">404</div>
        <p className="text-muted mt-3">الصفحة غير موجودة · Page not found</p>
        <Link href="/app" className="inline-block mt-6 text-brand hover:underline">مُقارِن ←</Link></div>
    </div>
  );
}
