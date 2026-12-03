import { useState } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { Send, ShieldCheck } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@workspace/ui/components/button"
import { SurfaceCard } from "@/components/shared/SurfaceCard"
import { EmptyState } from "@/components/shared/EmptyState"
import { StatusBadge } from "@/components/shared/StatusBadge"
import { getApiErrorMessage } from "@/lib/apiResponse"
import { sendCustomerPasswordRecovery } from "./customerAccess.api"
import { getCompanyPortalAccess, getPortalUsers, internalInvitations, portalInvitations, setCompanyPortalAccess, updateCustomerMembership as updateInternalMembership, updatePortalMembership, type CustomerRole, type MembershipStatus } from "./customerAccess.api"
import { InvitationDeliveryPanel } from "./InvitationDeliveryPanel"

export function CompanyCustomerAccessSection({ companyId, canManage, portalMode = false }: { companyId: string; canManage: boolean; portalMode?: boolean }) {
  const client = useQueryClient()
  const [actionPending, setActionPending] = useState(false)
  const [recoveryPending, setRecoveryPending] = useState<string | null>(null)
  async function sendRecovery(membershipId: string) {
    if (recoveryPending) return
    setRecoveryPending(membershipId)
    try { await sendCustomerPasswordRecovery(companyId, membershipId); toast.success("لینک بازیابی رمز به ایمیل کاربر ارسال شد؛ اعتبار لینک ۳۰ دقیقه است") }
    catch (error) { toast.error(getApiErrorMessage(error, "ارسال لینک بازیابی انجام نشد")) }
    finally { setRecoveryPending(null) }
  }
  const key = [portalMode ? "portal-company-users" : "company-portal-access", companyId] as const
  const query = useQuery({ queryKey: key, queryFn: () => portalMode ? getPortalUsers() : getCompanyPortalAccess(companyId) })
  const updateCustomerMembership: typeof updateInternalMembership = (_companyId, id, input) => portalMode ? updatePortalMembership(id, input) : updateInternalMembership(companyId, id, input)
  const run = async (action: () => Promise<unknown>, message: string) => {
    if (actionPending) return
    setActionPending(true)
    try { await action(); toast.success(message); await client.invalidateQueries({ queryKey: key }) }
    catch (error) { toast.error(getApiErrorMessage(error, "عملیات انجام نشد")) }
    finally { setActionPending(false) }
  }
  if (query.isLoading) return <SurfaceCard><p className="p-5 text-sm text-muted-foreground">در حال بارگذاری کاربران پرتال…</p></SurfaceCard>
  if (!query.data) return <SurfaceCard><p className="p-5 text-sm text-destructive">دریافت اطلاعات پرتال انجام نشد.</p></SurfaceCard>
  const data = query.data
  return <>
    <SurfaceCard>
      <fieldset disabled={actionPending} className="min-w-0">
      <div className="flex flex-wrap items-center gap-3 border-b p-5">
        <ShieldCheck className="size-5 text-[var(--app-primary)]" /><div><h2 className="font-bold">کاربران پرتال</h2><p className="text-xs text-muted-foreground">دسترسی مشتریان این شرکت</p></div>
        <div className="me-auto flex items-center gap-2"><span className="text-sm">{data.portalEnabled ? "فعال" : "غیرفعال"}</span>
          {!portalMode ? <button type="button" role="switch" aria-label="فعال‌سازی پرتال" aria-checked={data.portalEnabled} disabled={!canManage} className={`relative h-6 w-11 rounded-full disabled:opacity-50 ${data.portalEnabled ? "bg-primary" : "bg-muted"}`} onClick={() => void run(() => setCompanyPortalAccess(companyId, !data.portalEnabled), !data.portalEnabled ? "پرتال فعال شد" : "پرتال غیرفعال شد")}><span className={`absolute top-1 size-4 rounded-full bg-background ${data.portalEnabled ? "end-1" : "start-1"}`} /></button> : null}
        </div>
      </div>
      <div className="grid gap-5 p-5">
        {canManage && !portalMode && data.memberships.length > 0 ? <section className="rounded-xl border p-4">
          <h3 className="text-sm font-semibold">بازیابی حساب کاربران</h3>
          <p className="mt-1 text-xs leading-6 text-muted-foreground">ایمیل ورود هر کاربر در فهرست اعضا نمایش داده می‌شود. در صورت فراموشی رمز، لینک تعیین رمز جدید به همان ایمیل ارسال می‌شود. پس از تغییر رمز، نشست‌های قبلی پرتال باطل می‌شوند.</p>
          <div className="mt-3 grid gap-2">{data.memberships.map(member => <div key={member.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted/40 p-3">
            <div className="min-w-0"><p className="text-sm font-medium">{member.user.fullName}</p><p dir="ltr" className="break-all text-xs text-muted-foreground">{member.user.email}</p></div>
            <Button size="sm" variant="outline" disabled={Boolean(recoveryPending) || !data.portalEnabled || member.status !== "ACTIVE" || !member.user.isActive} onClick={() => void sendRecovery(member.id)}><Send className="size-4" />{recoveryPending === member.id ? "در حال ارسال…" : "ارسال لینک بازیابی رمز"}</Button>
          </div>)}</div>
        </section> : null}
        <section><h3 className="mb-3 text-sm font-semibold">اعضای پرتال</h3>{data.memberships.length ? <div className="grid gap-2">{data.memberships.map(m => <div key={m.id} className="flex flex-wrap items-center gap-3 rounded-xl border p-3"><div><div className="font-medium">{m.user.fullName}</div><div dir="ltr" className="text-xs text-muted-foreground">{m.user.email}</div></div><StatusBadge className="me-auto" tone={m.status === "ACTIVE" ? "success" : m.status === "SUSPENDED" ? "warning" : "neutral"}>{m.status === "ACTIVE" ? "فعال" : m.status === "SUSPENDED" ? "تعلیق‌شده" : "لغوشده"}</StatusBadge>{canManage && <><select aria-label="نقش کاربر پرتال" className="h-9 rounded-lg border bg-background px-2 text-sm" value={m.role} onChange={e => void run(() => updateCustomerMembership(companyId, m.id, { role: e.target.value as CustomerRole }), "نقش به‌روزرسانی شد")}><option value="CUSTOMER_ADMIN">مدیر پرتال</option><option value="CUSTOMER_USER">کاربر پرتال</option></select><select aria-label="وضعیت کاربر پرتال" className="h-9 rounded-lg border bg-background px-2 text-sm" value={m.status} onChange={e => void run(() => updateCustomerMembership(companyId, m.id, { status: e.target.value as MembershipStatus }), "وضعیت به‌روزرسانی شد")}><option value="ACTIVE">فعال</option><option value="SUSPENDED">تعلیق</option><option value="REVOKED">لغو</option></select></>}</div>)}</div> : <EmptyState title="هنوز کاربری عضو پرتال نیست" description="پس از فعال‌سازی پرتال، نخستین مدیر مشتری را دعوت کنید." />}</section>
        <InvitationDeliveryPanel key={`${portalMode}:${companyId}:${canManage}`} invitations={data.invitations} api={portalMode ? portalInvitations : internalInvitations(companyId)} canManage={canManage} enabled={data.portalEnabled} onChanged={() => client.invalidateQueries({ queryKey: key })} />
      </div>
      </fieldset>
    </SurfaceCard>
  </>
}
