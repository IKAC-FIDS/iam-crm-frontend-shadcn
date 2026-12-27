import { useState } from "react"
import { Link, useParams } from "react-router-dom"
import { LockKeyhole, Loader2 } from "lucide-react"
import { Button } from "@workspace/ui/components/button"
import { Input } from "@workspace/ui/components/input"
import { Label } from "@workspace/ui/components/label"
import { resetPortalPassword } from "./portalAuth.api"
import { getPortalAuthErrorMessage } from "./portalAuthError"

export function PortalResetPasswordPage() {
  const { token = "" } = useParams()
  const [password, setPassword] = useState("")
  const [confirmation, setConfirmation] = useState("")
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  async function submit(event: React.FormEvent) {
    event.preventDefault()
    if (pending) return
    setError(null)
    if (password !== confirmation) { setError("رمز عبور و تکرار آن یکسان نیستند"); return }
    setPending(true)
    try { await resetPortalPassword(token, password); setPassword(""); setConfirmation(""); setDone(true) }
    catch (error) { setError(getPortalAuthErrorMessage(error, "تغییر رمز انجام نشد؛ برای دریافت لینک جدید با مسئول شرکت تماس بگیرید")) }
    finally { setPending(false) }
  }
  return <main dir="rtl" className="grid min-h-svh place-items-center bg-background p-6"><section className="w-full max-w-md rounded-3xl border bg-card p-6 shadow-[var(--app-shadow-card)] sm:p-8">
    <div className="mb-4 grid size-12 place-items-center rounded-2xl bg-[var(--app-primary-soft)] text-[var(--app-primary)]"><LockKeyhole className="size-6" /></div>
    <h1 className="text-2xl font-bold">تعیین رمز جدید پرتال</h1>
    {done ? <div className="mt-5 grid gap-4"><p role="status" className="text-sm leading-7">رمز عبور تغییر کرد و نشست‌های قبلی پرتال باطل شدند. اکنون با ایمیل و رمز جدید وارد شوید.</p><Link className="text-sm font-semibold text-[var(--app-link)]" to="/portal/login">ورود به پرتال</Link></div> : <>
      <p className="mt-2 text-sm leading-7 text-muted-foreground">لینک بازیابی ۳۰ دقیقه اعتبار دارد و پس از تغییر رمز، قابل استفاده مجدد نیست.</p>
      {error ? <p role="alert" className="mt-4 rounded-xl bg-destructive/10 p-3 text-sm text-[var(--destructive-foreground)]">{error}</p> : null}
      <form className="mt-6 grid gap-4" onSubmit={submit}>
        <div className="grid gap-2"><Label htmlFor="new-password">رمز عبور جدید</Label><Input id="new-password" dir="ltr" type="password" autoComplete="new-password" required minLength={8} maxLength={72} disabled={pending} value={password} onChange={event => setPassword(event.target.value)} className="h-12 rounded-xl" /><p className="text-xs text-muted-foreground">حداقل ۸ کاراکتر</p></div>
        <div className="grid gap-2"><Label htmlFor="confirm-password">تکرار رمز عبور</Label><Input id="confirm-password" dir="ltr" type="password" autoComplete="new-password" required minLength={8} maxLength={72} disabled={pending} value={confirmation} onChange={event => setConfirmation(event.target.value)} className="h-12 rounded-xl" /></div>
        <Button type="submit" disabled={pending} className="h-12 rounded-xl">{pending ? <Loader2 className="size-4 animate-spin" /> : null}ثبت رمز جدید</Button>
      </form>
      <p className="mt-4 text-xs leading-6 text-muted-foreground">اگر لینک منقضی شده، از مسئول شرکت بخواهید لینک بازیابی جدید ارسال کند.</p>
    </>}
  </section></main>
}
