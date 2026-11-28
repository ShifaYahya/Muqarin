import { requireSession } from "@/lib/auth";
import { getOrg, listMembers } from "@/lib/data";
import { getT } from "@/lib/i18n";
import { can, PERMISSION_MATRIX, ROLES } from "@/lib/perm";
import { removeMemberAction, updateMemberRoleAction } from "../../actions";
import { Panel, PageHeader, Pill } from "@/components/ui";
import { ConfirmButton } from "@/components/client";
import { OrgForm, MemberSheet, RoleSelect } from "@/components/settings-forms";

const ACTIONS_AR: Record<string, [string, string]> = {
  editCatalog: ["إدارة الأصناف والموردين", "Manage items & suppliers"],
  editQuotes: ["إدخال وتعديل العروض", "Enter & edit quotes"],
  createOrder: ["إنشاء أوامر الشراء", "Create purchase orders"],
  approveOrder: ["اعتماد أو رفض الأوامر", "Approve or reject orders"],
  trackDelivery: ["تأكيد الاستلام", "Confirm deliveries"],
  importData: ["استيراد CSV", "Import CSV"],
  manageTeam: ["إدارة الفريق والإعدادات", "Manage team & settings"],
};

export default async function SettingsPage() {
  const s = await requireSession();
  const { t, locale } = await getT();
  const [org, members] = await Promise.all([getOrg(s.org), listMembers(s.org)]);
  const admin = can(s.role, "manageTeam");
  const ar = locale === "ar";
  return (
    <>
      <PageHeader title={t.team} />
      <div className="grid gap-5 lg:grid-cols-[1fr_1.2fr] items-start">
        <Panel>
          <h2 className="font-medium mb-4">{t.orgSettings}</h2>
          {org && <OrgForm org={org} disabled={!admin} />}
        </Panel>
        <Panel pad={false}>
          <div className="flex items-center justify-between p-5 pb-3">
            <h2 className="font-medium">{t.members}</h2>
            {admin && <MemberSheet />}
          </div>
          <table className="tbl">
            <thead><tr><th>{t.name}</th><th>{t.role}</th>{admin && <th />}</tr></thead>
            <tbody>
              {members.map((m) => (
                <tr key={m.id}>
                  <td><div className="font-medium">{m.name}</div><div className="text-faint text-[0.8rem]" dir="ltr">{m.email}</div></td>
                  <td>
                    {admin && m.id !== s.uid ? (
                      <form action={updateMemberRoleAction}><input type="hidden" name="id" value={m.id} /><RoleSelect value={m.role} /></form>
                    ) : <Pill tone="brand">{t[`role_${m.role}` as keyof typeof t] as string}</Pill>}
                  </td>
                  {admin && <td className="text-end">{m.id !== s.uid && (
                    <form action={removeMemberAction}><input type="hidden" name="id" value={m.id} /><ConfirmButton message={t.confirmDelete}>{t.delete}</ConfirmButton></form>
                  )}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
      </div>
      <Panel pad={false} className="mt-5 overflow-x-auto">
        <h2 className="font-medium p-5 pb-2">{t.permissions}</h2>
        <table className="tbl">
          <thead><tr><th /> {ROLES.map((r) => <th key={r}>{t[`role_${r}` as const]}</th>)}</tr></thead>
          <tbody>
            {Object.entries(PERMISSION_MATRIX).map(([action, roles]) => (
              <tr key={action}>
                <td>{ACTIONS_AR[action][ar ? 0 : 1]}</td>
                {ROLES.map((r) => <td key={r}>{(roles as readonly string[]).includes(r) ? <span className="text-brand" aria-label="yes">●</span> : <span className="text-line" aria-label="no">○</span>}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </Panel>
    </>
  );
}
