import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { useNavigate } from "react-router-dom"
import { ShieldCheck } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@workspace/ui/components/button"
import { Input } from "@workspace/ui/components/input"
import { Label } from "@workspace/ui/components/label"
import { ResponsiveModal } from "@/components/shared/ResponsiveModal"
import { unwrapApiResponse } from "@/lib/apiResponse"
import { portalApi, changePortalPassword, logoutAllPortal, revokePortalSession } from "./portalAuth.api"
import { getPortalAuthErrorMessage } from "./portalAuthError"
import { usePortalQueryScope, type PortalCompany, type PortalUser } from "./portalAuth.store"
import { PortalQueryState } from "./PortalQueryState"

type Session = { id: string; userAgent: string | null; createdAt: string; lastUsedAt: string; expiresAt: string; current: boolean }
export function PortalAccountPage() {
  const scope = usePortalQueryScope(), navigate = useNavigate()
  const account = useQuery({ queryKey: ["portal-account", scope], queryFn: async () => unwrapApiResponse<{ user: Pick<PortalUser, "id" | "fullName" | "email">; activeCompany: PortalCompany }>((await portalApi.get("/portal/account")).data) })
  const sessions = useQuery({ queryKey: ["portal-account-sessions", scope], queryFn: async () => unwrapApiResponse<Session[]>((await portalApi.get("/portal/account/sessions")).data) })
  const [current, setCurrent] = useState(""), [password, setPassword] = useState(""), [confirmation, setConfirmation] = useState("")
  const [action, setAction] = useState<{ kind: "password" | "all" | "session"; id?: string } | null>(null), [pending, setPending] = useState(false)
  async function confirmAction() {
    if (!action || pending) return
    setPending(true)
    try {
      if (action.kind === "password") { await changePortalPassword(current, password); toast.success("رمز تغییر کرد؛ دوباره وارد شوید"); navigate("/portal/login") }
      else if (action.kind === "all") { await logoutAllPortal(); navigate("/portal/login") }
      else { const result = await revokePortalSession(action.id!); if (result.revokedCurrentSession) navigate("/portal/login"); else await sessions.refetch() }
      setAction(null); setCurrent(""); setPassword(""); setConfirmation("")
    } catch (error) { toast.error(getPortalAuthErrorMessage(error, "عملیات امنیتی انجام نشد")) }
    finally { setPending(false) }
  }
  return <div className="grid gap-6">
    <h1 className="text-2xl font-bold">حساب و امنیت</h1>
    <section className="rounded-2xl border bg-card p-5"><h2 className="mb-4 font-bold">اطلاعات حساب و شرکت فعال</h2><PortalQueryState query={account} />{account.data ? <dl className="grid gap-4 text-sm sm:grid-cols-2"><div><dt className="text-muted-foreground">نام</dt><dd>{account.data.user.fullName}</dd></div><div><dt className="text-muted-foreground">ایمیل</dt><dd dir="ltr" className="text-end">{account.data.user.email}</dd></div><div><dt className="text-muted-foreground">شرکت</dt><dd>{account.data.activeCompany.brandName || account.data.activeCompany.legalName}</dd></div><div><dt className="text-muted-foreground">نقش</dt><dd>{account.data.activeCompany.role === "CUSTOMER_ADMIN" ? "مدیر پرتال" : "کاربر پرتال"}</dd></div></dl> : null}</section>
    <section className="rounded-2xl border bg-card p-5"><h2 className="mb-4 font-bold">تغییر رمز عبور</h2><form className="grid max-w-lg gap-4" onSubmit={event => { event.preventDefault(); if (password !== confirmation) { toast.error("رمز جدید و تکرار آن یکسان نیستند"); return } setAction({ kind: "password" }) }}>
      <div className="grid gap-2"><Label htmlFor="portal-current-password">رمز فعلی</Label><Input id="portal-current-password" type="password" autoComplete="current-password" required value={current} onChange={event => setCurrent(event.target.value)} /></div>
      <div className="grid gap-2"><Label htmlFor="portal-new-password">رمز جدید</Label><Input id="portal-new-password" type="password" autoComplete="new-password" required minLength={8} maxLength={72} value={password} onChange={event => setPassword(event.target.value)} /></div>
      <div className="grid gap-2"><Label htmlFor="portal-confirm-password">تکرار رمز جدید</Label><Input id="portal-confirm-password" type="password" autoComplete="new-password" required minLength={8} maxLength={72} value={confirmation} onChange={event => setConfirmation(event.target.value)} /></div>
      <p className="text-xs leading-6 text-muted-foreground">پس از تغییر رمز، همه نشست‌های پرتال این حساب باطل می‌شوند.</p><Button type="submit" disabled={pending}>تغییر رمز عبور</Button>
    </form></section>
    <section className="grid gap-4 rounded-2xl border bg-card p-5"><div className="flex flex-wrap justify-between gap-3"><h2 className="font-bold">نشست‌های فعال پرتال</h2><Button variant="outline" disabled={pending} onClick={() => setAction({ kind: "all" })}>خروج از همه دستگاه‌ها</Button></div><PortalQueryState query={sessions} />{sessions.data?.map(session => <div key={session.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3"><div className="min-w-0 flex-1"><p className="break-all text-sm">{session.userAgent || "دستگاه نامشخص"}{session.current ? " — نشست فعلی" : ""}</p><p className="mt-2 text-xs text-muted-foreground">ایجاد: {new Date(session.createdAt).toLocaleString("fa-IR")} — آخرین فعالیت: {new Date(session.lastUsedAt).toLocaleString("fa-IR")}</p></div><Button variant="outline" disabled={pending} onClick={() => setAction({ kind: "session", id: session.id })}>لغو نشست</Button></div>)}</section>
    <ResponsiveModal open={Boolean(action)} onClose={() => { if (!pending) setAction(null) }} title="تأیید عملیات امنیتی" icon={ShieldCheck}><p className="text-sm leading-7">{action?.kind === "password" ? "با تغییر رمز از تمام نشست‌های پرتال خارج می‌شوید. ادامه می‌دهید؟" : action?.kind === "all" ? "تمام نشست‌های پرتال، از جمله همین دستگاه، باطل شوند؟" : "این نشست پرتال باطل شود؟ اگر نشست فعلی باشد باید دوباره وارد شوید."}</p><div className="mt-4 flex gap-2"><Button disabled={pending} onClick={() => void confirmAction()}>{pending ? "در حال انجام…" : "تأیید"}</Button><Button variant="outline" disabled={pending} onClick={() => setAction(null)}>انصراف</Button></div></ResponsiveModal>
  </div>
}
