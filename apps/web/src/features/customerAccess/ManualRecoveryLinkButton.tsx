import { useState } from "react"
import { Copy, KeyRound, Loader2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@workspace/ui/components/button"
import { Input } from "@workspace/ui/components/input"
import { Label } from "@workspace/ui/components/label"
import { ResponsiveModal } from "@/components/shared/ResponsiveModal"
import { getApiErrorMessage } from "@/lib/apiResponse"
import { generateCustomerRecoveryLink, type ManualRecoveryLink } from "./customerAccess.api"

export function ManualRecoveryLinkButton({ companyId, membershipId, fullName, disabled }: { companyId: string; membershipId: string; fullName: string; disabled: boolean }) {
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState("")
  const [pending, setPending] = useState(false)
  // Bearer URL lives only in this modal's memory, never in Query cache or storage.
  const [link, setLink] = useState<ManualRecoveryLink | null>(null)
  const [error, setError] = useState<string | null>(null)
  function close() { if (!pending) { setOpen(false); setLink(null); setReason(""); setError(null) } }
  async function submit(event: React.FormEvent) {
    event.preventDefault()
    if (pending || reason.trim().length < 10) return
    setPending(true)
    setError(null)
    try { setLink(await generateCustomerRecoveryLink(companyId, membershipId, reason.trim())) }
    catch (error) { setError(getApiErrorMessage(error, "صدور لینک بازیابی انجام نشد")) }
    finally { setPending(false) }
  }
  async function copy() {
    if (!link) return
    try { if (!navigator.clipboard?.writeText) throw new Error("clipboard unavailable"); await navigator.clipboard.writeText(link.recoveryUrl); toast.success("لینک بازیابی کپی شد") }
    catch { toast.info("کپی خودکار ممکن نیست؛ لینک را از کادر انتخاب و کپی کنید") }
  }
  return <>
    <Button size="sm" variant="outline" disabled={disabled || pending} onClick={() => setOpen(true)}><KeyRound className="size-4" />دریافت لینک بازیابی بدون ایمیل</Button>
    <ResponsiveModal open={open} onClose={close} title="بازیابی دستی رمز پرتال" description={`بازیابی حساب ${fullName} بدون حذف عضویت یا نیاز به رمز فعلی`} icon={KeyRound}>
      {link ? <div className="grid gap-4">
        <p dir="ltr" className="break-all text-sm">{link.email}</p>
        <p className="text-sm leading-7">هیچ ایمیلی ارسال نشده است. لینک را در مرورگر باز کنید و رمز جدید تعیین کنید؛ برای حساب شخص دیگر، فقط پس از احراز هویت او لینک را امن تحویل دهید.</p>
        <p className="text-xs text-muted-foreground">اعتبار تا: {new Date(link.expiresAt).toLocaleString("fa-IR")}؛ پس از تغییر رمز، لینک قابل استفاده مجدد نیست.</p>
        <Input aria-label="آدرس بازیابی رمز" readOnly dir="ltr" value={link.recoveryUrl} onFocus={event => event.currentTarget.select()} />
        <Button type="button" onClick={() => void copy()}><Copy className="size-4" />کپی لینک بازیابی</Button>
        <p className="text-xs leading-6 text-muted-foreground">این لینک محرمانه است و پس از بستن پنجره نگهداری نمی‌شود.</p>
      </div> : <form className="grid gap-4" onSubmit={event => void submit(event)}>
        <p className="text-sm leading-7">لینک ۳۰ دقیقه‌ای برای تعیین رمز جدید صادر می‌شود؛ عضویت و نقش کاربر باقی می‌ماند و ایمیلی ارسال نمی‌شود. این اقدام با دلیل شما در سابقه ثبت خواهد شد.</p>
        <p className="rounded-xl bg-[var(--warning-light)] p-3 text-xs leading-6">پس از تغییر رمز، همه نشست‌های پرتال این حساب باطل می‌شوند. رمز جدید برای ورود به تمام شرکت‌های مرتبط با همین حساب استفاده خواهد شد.</p>
        {error ? <p role="alert" className="text-sm text-[var(--destructive-foreground)]">{error}</p> : null}
        <div className="grid gap-2"><Label htmlFor={`recovery-reason-${membershipId}`}>دلیل بازیابی (الزامی)</Label><textarea id={`recovery-reason-${membershipId}`} required minLength={10} maxLength={1000} rows={3} disabled={pending} value={reason} onChange={event => setReason(event.target.value)} className="w-full rounded-xl border bg-background p-3 text-sm leading-6" placeholder="مثلاً: فراموشی رمز حساب خودم و نرسیدن ایمیل بازیابی" /></div>
        <div className="flex justify-end gap-2"><Button type="button" variant="outline" disabled={pending} onClick={close}>انصراف</Button><Button type="submit" disabled={pending || reason.trim().length < 10}>{pending ? <Loader2 className="size-4 animate-spin" /> : null}صدور لینک بازیابی</Button></div>
      </form>}
    </ResponsiveModal>
  </>
}
