import { useState } from "react"
import { ShieldCheck } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@workspace/ui/components/button"
import { Label } from "@workspace/ui/components/label"
import { ResponsiveModal } from "@/components/shared/ResponsiveModal"
import { StatusBadge } from "@/components/shared/StatusBadge"
import { getApiErrorMessage } from "@/lib/apiResponse"
import { activateCustomerAccount, type PortalMembership } from "./customerAccess.api"

export function CustomerAccountState({ companyId, member, canActivate, onActivated }: { companyId: string; member: PortalMembership; canActivate: boolean; onActivated: () => Promise<unknown> }) {
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState("")
  const [pending, setPending] = useState(false)
  async function submit(event: React.FormEvent) {
    event.preventDefault()
    if (!canActivate || pending || reason.trim().length < 10) return
    setPending(true)
    try { await activateCustomerAccount(companyId, member.id, reason.trim()); setOpen(false); setReason(""); toast.success("حساب مشتری فعال شد؛ اکنون ورود یا بازیابی رمز را انجام دهید"); await onActivated() }
    catch (error) { toast.error(getApiErrorMessage(error, "فعال‌سازی حساب انجام نشد")) }
    finally { setPending(false) }
  }
  function close() { if (!pending) { setOpen(false); setReason("") } }
  return <div className="flex flex-wrap items-center gap-2">
    <StatusBadge tone={member.user.isActive ? "success" : "warning"}>{member.user.isActive ? "حساب فعال" : "حساب غیرفعال؛ ورود مسدود است"}</StatusBadge>
    {!member.user.isActive && canActivate && member.status === "ACTIVE" ? <Button size="sm" variant="outline" disabled={pending} onClick={() => setOpen(true)}>فعال‌سازی حساب با ثبت دلیل</Button> : null}
    <ResponsiveModal open={open} onClose={close} title="فعال‌سازی حساب مشتری" description={member.user.fullName} icon={ShieldCheck}>
      <form className="grid gap-4" onSubmit={event => void submit(event)}>
        <p className="text-sm leading-7">این عملیات فقط حساب کاربری را فعال می‌کند؛ رمز، نقش و وضعیت عضویت شرکت‌ها تغییر نمی‌کنند. پس از فعال‌سازی، ورود با رمز فعلی یا بازیابی رمز را انجام دهید.</p>
        <p className="rounded-xl bg-[var(--warning-light)] p-3 text-sm leading-7">حساب بین شرکت‌ها مشترک است؛ فعال‌سازی روی ورود به سایر شرکت‌هایی که این حساب در آن‌ها عضویت فعال دارد نیز اثر می‌گذارد.</p>
        <div className="grid gap-2"><Label htmlFor={`account-activation-${member.id}`}>دلیل فعال‌سازی (الزامی)</Label><textarea id={`account-activation-${member.id}`} required minLength={10} maxLength={1000} rows={3} disabled={pending} value={reason} onChange={event => setReason(event.target.value)} className="w-full rounded-xl border bg-background p-3 text-sm leading-6" placeholder="دلیل فعال‌سازی مجدد حساب را وارد کنید" /></div>
        <div className="flex justify-end gap-2"><Button type="button" variant="outline" disabled={pending} onClick={close}>انصراف</Button><Button type="submit" disabled={pending || reason.trim().length < 10}>{pending ? "در حال فعال‌سازی…" : "تأیید فعال‌سازی حساب"}</Button></div>
      </form>
    </ResponsiveModal>
  </div>
}
