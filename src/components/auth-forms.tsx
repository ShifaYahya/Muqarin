"use client";
import Link from "next/link";
import { ActionForm, Submit } from "./client";
import { useT } from "./i18n";
import { Field } from "./ui";
import { loginAction, signupAction } from "@/app/actions";

export function LoginForm() {
  const { t } = useT();
  return (
    <ActionForm action={loginAction} className="space-y-4">
      <Field label={t.email}><input name="email" type="email" required autoComplete="email" dir="ltr" className="ctl" /></Field>
      <Field label={t.password}><input name="password" type="password" required autoComplete="current-password" dir="ltr" className="ctl" /></Field>
      <Submit className="w-full">{t.login}</Submit>
      <p className="text-center text-[0.88rem] text-muted">{t.noAccount} <Link href="/signup" className="text-brand hover:underline">{t.signup}</Link></p>
    </ActionForm>
  );
}

export function SignupForm() {
  const { t } = useT();
  return (
    <ActionForm action={signupAction} className="space-y-4">
      <Field label={t.yourName}><input name="name" required autoComplete="name" className="ctl" /></Field>
      <Field label={t.businessName}><input name="business" required className="ctl" /></Field>
      <Field label={t.email}><input name="email" type="email" required autoComplete="email" dir="ltr" className="ctl" /></Field>
      <Field label={t.password} hint="8+"><input name="password" type="password" required minLength={8} autoComplete="new-password" dir="ltr" className="ctl" /></Field>
      <label className="flex items-center gap-2 text-[0.9rem]"><input type="checkbox" name="sample" defaultChecked className="accent-[#3a8270] h-4 w-4" />{t.withSample}</label>
      <Submit className="w-full">{t.signup}</Submit>
      <p className="text-center text-[0.88rem] text-muted">{t.haveAccount} <Link href="/login" className="text-brand hover:underline">{t.login}</Link></p>
    </ActionForm>
  );
}
