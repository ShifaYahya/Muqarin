import { getT } from "@/lib/i18n";
import { AuthShell } from "@/components/auth-shell";
import { SignupForm } from "@/components/auth-forms";
export default async function Signup() {
  const { t } = await getT();
  return <AuthShell title={t.signup} t={t}><SignupForm /></AuthShell>;
}
