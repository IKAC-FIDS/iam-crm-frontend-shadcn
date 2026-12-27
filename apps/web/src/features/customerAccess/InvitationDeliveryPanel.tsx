import { useState } from "react"
import { Copy, Loader2, Send } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@workspace/ui/components/button"
import { Input } from "@workspace/ui/components/input"
import { Label } from "@workspace/ui/components/label"
import { ResponsiveModal } from "@/components/shared/ResponsiveModal"
import { StatusBadge } from "@/components/shared/StatusBadge"
import { getApiErrorMessage } from "@/lib/apiResponse"
import type { CustomerRole, InvitationDeliveryApi, InvitationStatus, IssuedInvitation, PortalInvitation } from "./customerAccess.api"

const labels: Record<InvitationStatus, string> = { PENDING: "در انتظار پذیرش", ACCEPTED: "پذیرفته‌شده", EXPIRED: "منقضی‌شده", REVOKED: "لغوشده", SUPERSEDED: "جایگزین‌شده" }
const emailLabels = { NOT_SENT: "ایمیل ارسال نشده", SENT: "ارسال ایمیل تأیید شد", FAILED: "ارسال ایمیل ناموفق" }
type Confirmation = { invitation: PortalInvitation; action: "generate" | "resend" | "renew" | "revoke" }

// Sensitive issuance responses never enter a query/mutation cache or persistent store.
// Parent keys this component by company/principal context; closing clears the URL.
export function InvitationDeliveryPanel({ invitations, api, canManage, enabled, onChanged }: {
  invitations: PortalInvitation[]; api: InvitationDeliveryApi; canManage: boolean; enabled: boolean; onChanged: () => Promise<unknown>
}) {
  const [open, setOpen] = useState(false)
  const [email, setEmail] = useState("")
  const [role, setRole] = useState<CustomerRole>("CUSTOMER_USER")
  const [pending, setPending] = useState(false)
  const [issued, setIssued] = useState<IssuedInvitation | null>(null)
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null)

  async function copy(url: string) {
    try { if (!navigator.clipboard?.writeText) throw new Error("clipboard unavailable"); await navigator.clipboard.writeText(url); toast.success("لینک عضویت کپی شد") }
    catch { toast.info("کپی خودکار ممکن نیست؛ لینک را از کادر انتخاب و کپی کنید") }
  }
  async function issue(action: () => Promise<IssuedInvitation>, autoCopy = false) {
    if (pending) return
    setPending(true)
    setIssued(null)
    try {
      const result = await action()
      setIssued(result)
      setOpen(false)
      setConfirmation(null)
      setEmail("")
      if (result.emailDispatchStatus === "FAILED") toast.warning("دعوت‌نامه با موفقیت ایجاد شد، اما ارسال ایمیل انجام نشد. می‌توانید لینک عضویت را کپی کرده و به‌صورت دستی برای کاربر ارسال کنید.")
      else toast.success(result.emailDispatchStatus === "SENT" ? "دعوت‌نامه ایجاد و ارسال ایمیل تأیید شد" : "لینک جدید ایجاد شد؛ ایمیلی ارسال نشده است")
      if (autoCopy) await copy(result.invitationUrl)
      await onChanged()
    } catch (error) { toast.error(getApiErrorMessage(error, "صدور دعوت‌نامه انجام نشد")) }
    finally { setPending(false) }
  }
  async function confirmAction() {
    if (!confirmation || pending) return
    const { invitation, action } = confirmation
    if (action === "revoke") {
      setPending(true)
      try { await api.revoke(invitation.id); setConfirmation(null); setIssued(null); toast.success("دعوت‌نامه لغو شد"); await onChanged() }
      catch (error) { toast.error(getApiErrorMessage(error, "لغو دعوت انجام نشد")) }
      finally { setPending(false) }
    } else await issue(() => action === "generate" ? api.generateLink(invitation.id) : action === "resend" ? api.resend(invitation.id) : api.invite(invitation.normalizedEmail, invitation.role), action === "generate")
  }
  const expiredAt = (value: string) => new Date(value).toLocaleString("fa-IR", { dateStyle: "medium", timeStyle: "short" })

  return <section className="grid gap-3">
    <div className="flex flex-wrap items-center justify-between gap-3"><h3 className="text-sm font-semibold">دعوت‌نامه‌های عضویت</h3>{canManage ? <Button size="sm" disabled={!enabled || pending} onClick={() => setOpen(true)}>دعوت کاربر</Button> : null}</div>
    {!invitations.length ? <p className="text-sm text-muted-foreground">دعوت‌نامه‌ای ثبت نشده است.</p> : invitations.map(invitation => {
      const status = invitation.status ?? "PENDING"
      return <div key={invitation.id} className="grid gap-3 rounded-xl border p-4">
        <div className="flex flex-wrap items-center gap-2"><span dir="ltr" className="break-all text-sm">{invitation.normalizedEmail}</span><StatusBadge tone={status === "PENDING" ? "info" : "neutral"}>{labels[status]}</StatusBadge><span className="text-xs text-muted-foreground">{invitation.role === "CUSTOMER_ADMIN" ? "مدیر پرتال" : "کاربر پرتال"}</span></div>
        <p className="text-xs text-muted-foreground">اعتبار تا: {expiredAt(invitation.expiresAt)} — {emailLabels[invitation.emailDispatchStatus ?? "NOT_SENT"]}</p>
        {invitation.emailDispatchStatus === "FAILED" && status === "PENDING" ? <p className="text-xs leading-6 text-[var(--warning-foreground)] dark:text-[var(--warning-foreground)]">ارسال ایمیل انجام نشد؛ دعوت‌نامه معتبر است. برای ارسال دستی، لینک جدید ایجاد کنید.</p> : null}
        {canManage && (status === "PENDING" || status === "EXPIRED") ? <div className="flex flex-wrap gap-2">
          {status === "PENDING" ? <><Button size="sm" variant="outline" disabled={pending || !enabled} onClick={() => setConfirmation({ invitation, action: "generate" })}>ایجاد و کپی لینک جدید</Button><Button size="sm" variant="outline" disabled={pending || !enabled} onClick={() => setConfirmation({ invitation, action: "resend" })}>ارسال مجدد ایمیل</Button></> : <Button size="sm" variant="outline" disabled={pending || !enabled} onClick={() => setConfirmation({ invitation, action: "renew" })}>صدور دعوت‌نامه جدید</Button>}
          <Button size="sm" variant="ghost" disabled={pending} onClick={() => setConfirmation({ invitation, action: "revoke" })}>لغو دعوت‌نامه</Button>
        </div> : null}
      </div>
    })}
    <ResponsiveModal open={open} onClose={() => { if (!pending) setOpen(false) }} title="دعوت کاربر پرتال" description="دعوت‌نامه ایجاد می‌شود؛ حتی در صورت خطای ایمیل، لینک قابل اشتراک دستی است." icon={Send}>
      <form className="grid gap-4" onSubmit={event => { event.preventDefault(); void issue(() => api.invite(email, role)) }}>
        <div className="grid gap-2"><Label htmlFor="invitation-email">ایمیل</Label><Input id="invitation-email" dir="ltr" type="email" required disabled={pending} value={email} onChange={event => setEmail(event.target.value)} /></div>
        <div className="grid gap-2"><Label htmlFor="invitation-role">نقش</Label><select id="invitation-role" className="h-10 rounded-lg border bg-background px-3" disabled={pending} value={role} onChange={event => setRole(event.target.value as CustomerRole)}><option value="CUSTOMER_ADMIN">مدیر پرتال</option><option value="CUSTOMER_USER">کاربر پرتال</option></select></div>
        <Button type="submit" disabled={pending}>{pending ? <Loader2 className="size-4 animate-spin" /> : null}ارسال دعوت</Button>
      </form>
    </ResponsiveModal>
    <ResponsiveModal open={Boolean(confirmation)} onClose={() => { if (!pending) setConfirmation(null) }} title="تأیید عملیات دعوت‌نامه" icon={Send}>
      <p className="text-sm leading-7">{confirmation?.action === "revoke" ? "دعوت‌نامه لغو و لینک عضویت غیرفعال می‌شود. آیا ادامه می‌دهید؟" : confirmation?.action === "renew" ? "دعوت قبلی منقضی شده است. دعوت‌نامه جدید با اعتبار ۷۲ ساعت صادر و ارسال ایمیل امتحان می‌شود. آیا ادامه می‌دهید؟" : "با ایجاد لینک جدید، لینک قبلی عضویت غیرفعال خواهد شد. آیا ادامه می‌دهید؟"}</p>
      <div className="mt-4 flex gap-2"><Button disabled={pending} onClick={() => void confirmAction()}>{pending ? "در حال انجام…" : "ادامه"}</Button><Button variant="outline" disabled={pending} onClick={() => setConfirmation(null)}>انصراف</Button></div>
    </ResponsiveModal>
    <ResponsiveModal open={Boolean(issued)} onClose={() => setIssued(null)} title="لینک عضویت" description="این لینک محرمانه است؛ فقط برای مشتری موردنظر ارسال کنید. پس از بستن این پنجره، لینک نگهداری نمی‌شود." icon={Copy}>
      {issued ? <div className="grid gap-4">
        <p dir="ltr" className="break-all text-sm">{issued.normalizedEmail}</p>
        <p className="text-xs">{emailLabels[issued.emailDispatchStatus ?? "NOT_SENT"]} — اعتبار تا {expiredAt(issued.expiresAt)}</p>
        {issued.emailDispatchStatus === "FAILED" ? <p role="status" className="rounded-xl bg-[var(--warning-light)] p-3 text-sm leading-7">دعوت‌نامه با موفقیت ایجاد شد، اما ارسال ایمیل انجام نشد. می‌توانید لینک عضویت را کپی کرده و به‌صورت دستی برای کاربر ارسال کنید.</p> : null}
        <Input aria-label="لینک عضویت" dir="ltr" readOnly value={issued.invitationUrl} onFocus={event => event.currentTarget.select()} />
        <Button onClick={() => void copy(issued.invitationUrl)}><Copy className="size-4" />کپی لینک عضویت</Button>
        <p className="text-xs leading-6 text-muted-foreground">صدور یا کپی لینک به معنای تحویل آن به گیرنده نیست.</p>
      </div> : null}
    </ResponsiveModal>
  </section>
}
