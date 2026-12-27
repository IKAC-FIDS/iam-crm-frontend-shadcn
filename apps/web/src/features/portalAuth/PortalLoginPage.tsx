import { useState } from "react"
import { ArrowLeft, CheckCircle2, Eye, EyeOff, Loader2, LockKeyhole, Mail, Sparkles } from "lucide-react"
import { uiText } from "@/config/uiText"
import { useNavigate } from "react-router-dom"
import { Button } from "@workspace/ui/components/button"
import { Input } from "@workspace/ui/components/input"
import { Label } from "@workspace/ui/components/label"
import { getPortalAuthErrorMessage as getApiErrorMessage } from "./portalAuthError"
import { loginPortal } from "./portalAuth.api"

export function PortalLoginPage() {
  const [showPassword, setShowPassword] = useState(false)
  const navigate = useNavigate(), [email, setEmail] = useState(""), [password, setPassword] = useState(""), [error, setError] = useState<string | null>(null), [pending, setPending] = useState(false)
  async function submit(e: React.FormEvent) { e.preventDefault(); setPending(true); setError(null); try { const result = await loginPortal(email, password); navigate("requiresCompanySelection" in result ? "/portal/select-company" : "/portal/home", { replace: true }) } catch (err) { setError(getApiErrorMessage(err, "ورود به پرتال انجام نشد")) } finally { setPending(false) } }
  return (
    <main className="grid min-h-svh w-full bg-background lg:grid-cols-2" dir="rtl">
      <section className="flex min-h-svh flex-col px-6 py-6 sm:px-10 md:px-14 lg:px-16 xl:px-24">
        <div className="flex items-center gap-3">
          <div className="grid size-12 shrink-0 place-items-center rounded-2xl bg-card p-1.5 shadow-[var(--app-shadow-card)] ring-1 ring-border">
            <img src="/neshane-logo.png" alt="لوگوی نشان" className="size-full object-contain" />
          </div>
          <div><div className="font-bold text-foreground">{uiText.app.name}</div><div className="text-xs text-muted-foreground">پرتال مشتریان نشان</div></div>
        </div>

        <div className="flex flex-1 items-center justify-center py-10">
          <div className="w-full max-w-[430px]">
            <div className="mb-8">
              <div className="mb-4 grid size-12 place-items-center rounded-2xl bg-[var(--app-primary-soft)] text-[var(--app-primary)]"><LockKeyhole className="size-6" aria-hidden="true" /></div>
              <h1 className="text-3xl font-bold tracking-tight text-foreground">ورود به پرتال مشتریان</h1>
              <p className="mt-2 text-sm leading-7 text-muted-foreground">برای دسترسی به شرکت‌ها و حساب پرتال خود وارد شوید.</p>
            </div>

            {error ? <div role="alert" className="mb-5 rounded-xl border border-destructive/20 bg-[var(--destructive-soft)] px-4 py-3 text-sm leading-6 text-[var(--destructive-foreground)]">{error}</div> : null}

            <form onSubmit={submit} className="grid gap-5" aria-busy={pending}>
              <div className="grid gap-2">
                <Label htmlFor="portal-email" className="text-foreground">ایمیل</Label>
                <div className="relative" dir="ltr">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                  <Input id="portal-email" dir="ltr" type="email" autoComplete="email" placeholder="you@company.com" value={email} onChange={e => setEmail(e.target.value)} disabled={pending} required className="h-12 rounded-xl border-input bg-card pl-10 text-left focus-visible:ring-ring" />
                </div>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="portal-password" className="text-foreground">رمز عبور</Label>
                <div className="relative" dir="ltr">
                  <LockKeyhole className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                  <Input id="portal-password" dir="ltr" type={showPassword ? "text" : "password"} autoComplete="current-password" placeholder="••••••••" value={password} onChange={e => setPassword(e.target.value)} disabled={pending} required minLength={8} className="h-12 rounded-xl border-input bg-card px-10 text-left focus-visible:ring-ring" />
                  <button type="button" onClick={() => setShowPassword(value => !value)} className="absolute right-2 top-1/2 inline-flex size-8 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring" aria-label={showPassword ? "پنهان کردن رمز عبور" : "نمایش رمز عبور"} aria-pressed={showPassword}>
                    {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                </div>
              </div>
              <Button type="submit" size="lg" disabled={pending} className="h-12 w-full rounded-xl font-semibold shadow-[var(--app-shadow-card)]">
                <span>{pending ? "در حال ورود…" : "ورود به پرتال"}</span>
                {pending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <ArrowLeft className="size-4" aria-hidden="true" />}
              </Button>
              <div className="rounded-xl border border-border bg-muted/70 px-4 py-3 text-center text-xs leading-6 text-muted-foreground">با ایمیل و رمز عبور حساب پرتال خود وارد شوید. برای دریافت دسترسی با مسئول شرکت تماس بگیرید.</div>
            </form>
          </div>
        </div>
        <p className="text-center text-xs leading-6 text-muted-foreground">این صفحه مخصوص کاربران پرتال مشتریان است.</p>
      </section>

      <section className="relative hidden min-h-svh overflow-hidden bg-[var(--nav-bg)] p-12 text-[var(--nav-text)] lg:flex xl:p-16">
        <div className="pointer-events-none absolute inset-0" aria-hidden="true">
          <div className="absolute -start-24 top-24 size-80 rounded-full bg-[var(--app-primary)]/20 blur-3xl" />
          <div className="absolute -bottom-20 end-0 size-96 rounded-full bg-[var(--info)]/15 blur-3xl" />
          <div className="absolute inset-0 opacity-[0.08]" style={{ backgroundImage: "linear-gradient(color-mix(in srgb, var(--nav-text) 12%, transparent) 1px, transparent 1px), linear-gradient(90deg, color-mix(in srgb, var(--nav-text) 12%, transparent) 1px, transparent 1px)", backgroundSize: "36px 36px" }} />
        </div>
        <div className="relative flex w-full flex-col justify-between gap-12">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-[color-mix(in_srgb,var(--nav-text)_15%,transparent)] bg-[color-mix(in_srgb,var(--nav-text)_10%,transparent)] px-3 py-1.5 text-xs text-[color-mix(in_srgb,var(--nav-text)_80%,transparent)] backdrop-blur"><Sparkles className="size-3.5" aria-hidden="true" />پرتال مشتریان نشان</div>
            <div className="mt-12 max-w-xl"><h2 className="text-4xl font-bold leading-[1.5] xl:text-5xl">ارتباطی نزدیک‌تر،<br />دسترسی ساده‌تر.</h2><p className="mt-6 text-sm leading-8 text-[color-mix(in_srgb,var(--nav-text)_65%,transparent)]">فضایی اختصاصی برای دسترسی به شرکت‌ها و حساب کاربری پرتال شما.</p></div>
          </div>
          <div className="grid gap-3">
            {["ورود با حساب اختصاصی پرتال", "دسترسی به شرکت‌های مرتبط با حساب شما", "محیطی یکپارچه و متناسب با سطح دسترسی"].map(item => <div key={item} className="flex items-center gap-3 rounded-2xl border border-[color-mix(in_srgb,var(--nav-text)_10%,transparent)] bg-[color-mix(in_srgb,var(--nav-text)_7%,transparent)] px-4 py-4 backdrop-blur"><CheckCircle2 className="size-5 shrink-0 text-[var(--info)]" aria-hidden="true" /><span className="text-sm text-[color-mix(in_srgb,var(--nav-text)_85%,transparent)]">{item}</span></div>)}
          </div>
        </div>
      </section>
    </main>
  )
}
