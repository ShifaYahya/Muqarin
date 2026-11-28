"use client";
import { ActionForm, Sheet, Submit } from "./client";
import { useT } from "./i18n";
import { btn, Field } from "./ui";
import { addMemberAction, updateOrgAction } from "@/app/actions";
import { ROLES } from "@/lib/perm";
import type { Org } from "@/lib/data";

export function OrgForm({ org, disabled }: { org: Org; disabled: boolean }) {
  const { t } = useT();
  return (
    <ActionForm action={updateOrgAction} toast={t.saved} className="space-y-4">
      <fieldset disabled={disabled} className="space-y-4">
        <Field label={t.orgName}><input name="name" defaultValue={org.name} className="ctl" /></Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label={t.currency}>
            <select name="currency" defaultValue={org.currency} className="ctl">{["SAR", "AED", "KWD", "QAR", "BHD", "OMR", "EGP", "JOD", "USD"].map((c) => <option key={c}>{c}</option>)}</select>
          </Field>
          <Field label={t.approvalThreshold}><input name="approval_threshold" type="number" min="0" step="100" defaultValue={Number(org.approval_threshold)} className="ctl tnum" /></Field>
        </div>
        <p className="text-faint text-[0.8rem]">{t.approvalThresholdHint}</p>
        {!disabled && <Submit>{t.save}</Submit>}
      </fieldset>
    </ActionForm>
  );
}

export function MemberSheet() {
  const { t } = useT();
  return (
    <Sheet title={t.inviteMember} trigger={t.inviteMember} triggerClass={btn("primary", "sm")}>
      {(close) => (
        <ActionForm action={addMemberAction} onDone={close} toast={t.saved} className="grid gap-4 sm:grid-cols-2">
          <Field label={t.name}><input name="name" className="ctl" /></Field>
          <Field label={t.email}><input name="email" type="email" required dir="ltr" className="ctl" /></Field>
          <Field label={t.role}><select name="role" defaultValue="buyer" className="ctl">{ROLES.map((r) => <option key={r} value={r}>{t[`role_${r}` as const]}</option>)}</select></Field>
          <Field label={t.tempPassword}><input name="password" type="text" minLength={8} required dir="ltr" className="ctl" /></Field>
          <div className="sm:col-span-2 flex justify-end gap-2"><button type="button" onClick={close} className={btn("ghost")}>{t.cancel}</button><Submit>{t.add}</Submit></div>
        </ActionForm>
      )}
    </Sheet>
  );
}

export function RoleSelect({ value }: { value: string }) {
  const { t } = useT();
  return (
    <select name="role" defaultValue={value} className="ctl !py-1 w-auto" onChange={(e) => e.currentTarget.form?.requestSubmit()}>
      {ROLES.map((r) => <option key={r} value={r}>{t[`role_${r}` as const]}</option>)}
    </select>
  );
}
