import { getT } from "@/lib/i18n";
import { AuthShell } from "@/components/auth-shell";
import { LoginForm } from "@/components/auth-forms";
export default async function Login() {
  const { t } = await getT();
  return <AuthShell title={t.login} t={t}><LoginForm /></AuthShell>;
}
