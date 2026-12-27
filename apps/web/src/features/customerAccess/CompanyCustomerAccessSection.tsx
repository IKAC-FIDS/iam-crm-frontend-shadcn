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
import { ManualRecoveryLinkButton } from "./ManualRecoveryLinkButton"
import { CustomerAccountState } from "./CustomerAccountState"
import { usePortalQueryScope } from "@/features/portalAuth/portalAuth.store"
import { ResponsiveModal } from "@/components/shared/ResponsiveModal"
import { Label } from "@workspace/ui/components/label"
import { useAuthStore } from "@/store/authStore"
import { adminRevokeCustomerMembership, type PortalMembership } from "./customerAccess.api"

export function CompanyCustomerAccessSection({ companyId, canManage, portalMode = false }: { companyId: string; canManage: boolean; portalMode?: boolean }) {
  const client = useQueryClient()
  const portalScope = usePortalQueryScope()
  const internalRole = useAuthStore(state => state.user?.role)
  const canAdminRevoke = !portalMode && canManage && internalRole === "ADMIN"
  const [revokeTarget, setRevokeTarget] = useState<PortalMembership | null>(null)
  const [revokeReason, setRevokeReason] = useState("")
  const [actionPending, setActionPending] = useState(false)
  const [recoveryPending, setRecoveryPending] = useState<string | null>(null)
  async function sendRecovery(membershipId: string) {
    if (recoveryPending) return
    setRecoveryPending(membershipId)
    try { await sendCustomerPasswordRecovery(companyId, membershipId); toast.success("لینک بازیابی رمز به ایمیل کاربر ارسال شد؛ اعتبار لینک ۳۰ دقیقه است") }
    catch (error) { toast.error(getApiErrorMessage(error, "ارسال لینک بازیابی انجام نشد")) }
    finally { setRecoveryPending(null) }
  }
  const key = portalMode ? ["portal-company-users", companyId, portalScope] as const : ["company-portal-access", companyId] as const
  const query = useQuery({ queryKey: key, queryFn: () => portalMode ? getPortalUsers() : getCompanyPortalAccess(companyId) })
  async function submitAdminRevoke(event: React.FormEvent) {
    event.preventDefault()
    if (!revokeTarget || !canAdminRevoke || actionPending || revokeReason.trim().length < 10) return
    setActionPending(true)
    try {
      await adminRevokeCustomerMembership(companyId, revokeTarget.id, revokeReason.trim())
      setRevokeTarget(null)
      setRevokeReason("")
      toast.success("عضویت کاربر در پرتال این شرکت لغو شد")
      await client.invalidateQueries({ queryKey: key })
    } catch (error) { toast.error(getApiErrorMessage(error, "حذف عضویت انجام نشد")) }
    finally { setActionPending(false) }
  }
  const updateCustomerMembership: typeof updateInternalMembership = (_companyId, id, input) => portalMode ? updatePortalMembership(id, input) : updateInternalMembership(companyId, id, input)
  const run = async (action: () => Promise<unknown>, message: string) => {
    if (actionPending) return
    setActionPending(true)
    try { await action(); toast.success(message); await client.invalidateQueries({ queryKey: key }) }
    catch (error) { toast.error(getApiErrorMessage(error, "عملیات انجام نشد")) }
    finally { setActionPending(false) }
  }
  if (query.isLoading) return <SurfaceCard><p className="p-5 text-sm text-muted-foreground">در حال بارگذاری کاربران پرتال…</p></SurfaceCard>
  if (!query.data) return <SurfaceCard><p className="p-5 text-sm text-[var(--destructive-foreground)]">دریافت اطلاعات پرتال انجام نشد.</p></SurfaceCard>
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
          <p className="mt-1 text-xs leading-6 text-muted-foreground">برای رمز فراموش‌شده، لینک بازیابی ایمیل کنید؛ اگر ایمیل نمی‌رسد، ادمین سامانه می‌تواند با ثبت دلیل لینک بازیابی دستی بگیرد. نیازی به حذف عضویت نیست.</p>
          <div className="mt-3 grid gap-2">{data.memberships.map(member => <div key={member.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted/40 p-3">
            <div className="min-w-0"><p className="text-sm font-medium">{member.user.fullName}</p><p dir="ltr" className="break-all text-xs text-muted-foreground">{member.user.email}</p></div>
             <Button size="sm" variant="outline" disabled={Boolean(recoveryPending) || !data.portalEnabled || member.status !== "ACTIVE" || !member.user.isActive} onClick={() => void sendRecovery(member.id)}><Send className="size-4" />{recoveryPending === member.id ? "در حال ارسال…" : "ارسال لینک بازیابی رمز"}</Button>
             {canAdminRevoke ? <ManualRecoveryLinkButton key={`${companyId}:${member.id}`} companyId={companyId} membershipId={member.id} fullName={member.user.fullName} disabled={actionPending || !data.portalEnabled || member.status !== "ACTIVE" || !member.user.isActive} /> : null}
             {canAdminRevoke && member.status !== "REVOKED" ? <Button size="sm" variant="outline" className="text-[var(--destructive-foreground)]" disabled={actionPending} onClick={() => { setRevokeTarget(member); setRevokeReason("") }}>حذف عضویت با ثبت دلیل</Button> : null}
          </div>)}</div>
        </section> : null}
        <section>
          <h3 className="mb-3 text-sm font-semibold">اعضای پرتال</h3>
          {data.memberships.length ? <div className="grid gap-2">{data.memberships.map(m => <div key={m.id} className="flex flex-wrap items-center gap-3 rounded-xl border p-3">
            <div><div className="font-medium">{m.user.fullName}</div><div dir="ltr" className="text-xs text-muted-foreground">{m.user.email}</div></div>
            <StatusBadge tone={m.status === "ACTIVE" ? "success" : m.status === "SUSPENDED" ? "warning" : "neutral"}>{m.status === "ACTIVE" ? "عضویت فعال" : m.status === "SUSPENDED" ? "عضویت تعلیق‌شده" : "عضویت لغوشده"}</StatusBadge>
            <CustomerAccountState key={`${companyId}:${m.id}:${canAdminRevoke}`} companyId={companyId} member={m} canActivate={canAdminRevoke} onActivated={() => Promise.all([client.invalidateQueries({ queryKey: ["company-portal-access"] }), client.invalidateQueries({ queryKey: ["portal-company-users"] })])} />
            {canManage && <><select aria-label="نقش کاربر پرتال" className="h-9 rounded-lg border bg-background px-2 text-sm" value={m.role} onChange={e => void run(() => updateCustomerMembership(companyId, m.id, { role: e.target.value as CustomerRole }), "نقش به‌روزرسانی شد")}><option value="CUSTOMER_ADMIN">مدیر پرتال</option><option value="CUSTOMER_USER">کاربر پرتال</option></select><select aria-label="وضعیت کاربر پرتال" className="h-9 rounded-lg border bg-background px-2 text-sm" value={m.status} onChange={e => void run(() => updateCustomerMembership(companyId, m.id, { status: e.target.value as MembershipStatus }), "وضعیت به‌روزرسانی شد")}><option value="ACTIVE">فعال</option><option value="SUSPENDED">تعلیق</option><option value="REVOKED">لغو</option></select></>}
          </div>)}</div> : <EmptyState title="هنوز کاربری عضو پرتال نیست" description="پس از فعال‌سازی پرتال، نخستین مدیر مشتری را دعوت کنید." />}
        </section>
        <InvitationDeliveryPanel key={`${portalMode}:${companyId}:${canManage}`} invitations={data.invitations} api={portalMode ? portalInvitations : internalInvitations(companyId)} canManage={canManage} enabled={data.portalEnabled} onChanged={() => client.invalidateQueries({ queryKey: key })} />
      </div>
      </fieldset>
    </SurfaceCard>
    <ResponsiveModal open={Boolean(revokeTarget)} onClose={() => { if (!actionPending) { setRevokeTarget(null); setRevokeReason("") } }} title="حذف عضویت پرتال با ثبت دلیل" description="ویژه ادمین داخلی سامانه؛ حتی برای آخرین مدیر فعال پرتال." icon={ShieldCheck}>
      <form className="grid gap-4" onSubmit={event => void submitAdminRevoke(event)}>
        <p className="text-sm leading-7">عضویت «{revokeTarget?.user.fullName}» در پرتال این شرکت لغو می‌شود. حساب و سوابق حذف نمی‌شوند و دسترسی به شرکت‌های دیگر تغییر نمی‌کند. نشست‌ها و دعوت‌های استفاده‌نشده مرتبط با همین شرکت باطل خواهند شد.</p>
        {revokeTarget?.role === "CUSTOMER_ADMIN" && query.data?.memberships.filter(member => member.role === "CUSTOMER_ADMIN" && member.status === "ACTIVE" && member.id !== revokeTarget.id).length === 0 ? <p className="rounded-xl bg-destructive/10 p-3 text-sm leading-7 text-[var(--destructive-foreground)]">این شرکت پس از حذف عضویت، مدیر فعال پرتال نخواهد داشت؛ برای مدیریت توسط مشتری باید مدیر جدیدی تعیین یا دعوت کنید.</p> : null}
        <div className="grid gap-2"><Label htmlFor="admin-revoke-reason">دلیل حذف عضویت (الزامی)</Label><textarea id="admin-revoke-reason" required minLength={10} maxLength={1000} rows={3} disabled={actionPending} value={revokeReason} onChange={event => setRevokeReason(event.target.value)} className="w-full rounded-xl border bg-background p-3 text-sm leading-6" placeholder="دلیل حذف عضویت را با حداقل ۱۰ کاراکتر وارد کنید" /><p className="text-xs text-muted-foreground">دلیل همراه با نام اقدام‌کننده و زمان عملیات در سابقه ثبت می‌شود.</p></div>
        <div className="flex justify-end gap-2"><Button type="button" variant="outline" disabled={actionPending} onClick={() => { setRevokeTarget(null); setRevokeReason("") }}>انصراف</Button><Button type="submit" disabled={actionPending || revokeReason.trim().length < 10}>{actionPending ? "در حال حذف عضویت…" : "تأیید حذف عضویت"}</Button></div>
      </form>
    </ResponsiveModal>
  </>
}
