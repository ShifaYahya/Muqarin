import { getT } from "@/lib/i18n";
import { AuthShell } from "@/components/auth-shell";
import { LoginForm } from "@/components/auth-forms";

export default async function Login({ searchParams }: { searchParams: Promise<{ setup?: string; demo?: string }> }) {
  const { t, locale } = await getT();
  const sp = await searchParams;
  const ar = locale === "ar";
  const notice = sp.setup
    ? ar ? "قاعدة البيانات غير متصلة بعد. أضف المتغير DATABASE_URL في إعدادات Vercel ثم أعد النشر." : "The database isn't connected yet. Add DATABASE_URL in Vercel settings and redeploy."
    : sp.demo
      ? ar ? "مساحة العرض غير مُجهّزة. شغّل npm run db:seed مرة واحدة." : "The demo workspace isn't seeded yet. Run npm run db:seed once."
      : null;
  return (
    <AuthShell title={t.login} t={t}>
      {notice && <p role="alert" className="mb-5 rounded-xl bg-saffron-soft text-saffron-deep px-3 py-2.5 text-[0.88rem] leading-relaxed">{notice}</p>}
      <LoginForm />
    </AuthShell>
  );
}
