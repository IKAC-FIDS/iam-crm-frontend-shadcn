import { useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Fingerprint,
  LockKeyhole,
  Mail,
  Sparkles,
} from "lucide-react"
import { useForm } from "react-hook-form"
import { z } from "zod"

import { Button } from "@workspace/ui/components/button"
import { Input } from "@workspace/ui/components/input"
import { Label } from "@workspace/ui/components/label"

import { uiText } from "@/config/uiText"
import { getApiErrorMessage } from "@/lib/apiResponse"
import { useAuth } from "../hooks/useAuth"
import { usePasskeyLogin } from "../hooks/usePasskeyLogin"

const loginText = uiText.auth.login

const loginSchema = z.object({
  email: z.string().email(loginText.validation.invalidEmail),
  password: z.string().min(6, loginText.validation.shortPassword),
})

type LoginFormData = z.infer<typeof loginSchema>

export function LoginPage() {
  const { login, isLoading } = useAuth()
  const { loginWithPasskey, isPasskeyLoading } = usePasskeyLogin()
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
  })

  const onSubmit = async (data: LoginFormData) => {
    try {
      setError(null)
      await login(data)
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, loginText.errors.loginFailed))
    }
  }

  const onPasskeyLogin = async () => {
    try {
      setError(null)
      await loginWithPasskey()
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, err instanceof Error ? err.message : "ورود با Passkey انجام نشد."))
    }
  }

  return (
    <main className="grid min-h-svh w-full bg-background lg:grid-cols-2">
      <section className="flex min-h-svh flex-col px-6 py-6 sm:px-10 md:px-14 lg:px-16 xl:px-24">
        <div className="flex items-center gap-3">
          <div className="grid size-12 shrink-0 place-items-center rounded-2xl bg-card p-1.5 shadow-[var(--app-shadow-card)] ring-1 ring-border">
            <img src="/neshane-logo.png" alt="لوگوی NESHANE OPERATION CENTER" className="size-full object-contain" />
          </div>

          <div>
            <div className="font-bold text-foreground">{uiText.app.name}</div>
            <div className="text-xs text-muted-foreground">{uiText.app.tagline}</div>
          </div>
        </div>

        <div className="flex flex-1 items-center justify-center py-10">
          <div className="w-full max-w-[430px]">
            <div className="mb-8">
              <div className="mb-4 grid size-12 place-items-center rounded-2xl bg-[var(--app-primary-soft)] text-[var(--app-primary)]">
                <LockKeyhole className="size-6" />
              </div>

              <h1 className="text-3xl font-bold tracking-tight text-foreground">
                {loginText.title}
              </h1>

              <p className="mt-2 text-sm leading-7 text-muted-foreground">
                {loginText.description}
              </p>
            </div>

            {error ? (
              <div
                role="alert"
                className="mb-5 rounded-xl border border-destructive/20 bg-[var(--destructive-soft)] px-4 py-3 text-sm leading-6 text-[var(--destructive-foreground)]"
              >
                {error}
              </div>
            ) : null}

            <form
              onSubmit={handleSubmit(onSubmit)}
              className="grid gap-5"
              noValidate
            >
              <div className="grid gap-2">
                <Label htmlFor="email" className="text-foreground">
                  {loginText.emailLabel}
                </Label>

                <div className="relative">
                  <Mail className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />

                  <Input
                    id="email"
                    type="email"
                    autoComplete="email"
                    placeholder={loginText.emailPlaceholder}
                    dir="ltr"
                    className="h-12 rounded-xl border-input bg-card ps-10 text-left focus-visible:ring-ring"
                    aria-invalid={Boolean(errors.email)}
                    {...register("email")}
                  />
                </div>

                {errors.email ? (
                  <p className="text-xs text-[var(--destructive-foreground)]">
                    {errors.email.message}
                  </p>
                ) : null}
              </div>

              <div className="grid gap-2">
                <div className="flex items-center justify-between gap-3">
                  <Label htmlFor="password" className="text-foreground">
                    {loginText.passwordLabel}
                  </Label>

                  <button
                    type="button"
                    className="text-xs font-medium text-[var(--app-link)] transition hover:text-[var(--app-link-hover)]"
                  >
                    {loginText.forgotPassword}
                  </button>
                </div>

                <div className="relative">
                  <LockKeyhole className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />

                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    placeholder="••••••••"
                    dir="ltr"
                    className="h-12 rounded-xl border-input bg-card px-10 text-left focus-visible:ring-ring"
                    aria-invalid={Boolean(errors.password)}
                    {...register("password")}
                  />

                  <button
                    type="button"
                    onClick={() => setShowPassword((value) => !value)}
                    className="absolute end-2 top-1/2 inline-flex size-8 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
                    aria-label={
                      showPassword
                        ? loginText.passwordVisibility.hide
                        : loginText.passwordVisibility.show
                    }
                  >
                    {showPassword ? (
                      <EyeOff className="size-4" />
                    ) : (
                      <Eye className="size-4" />
                    )}
                  </button>
                </div>

                {errors.password ? (
                  <p className="text-xs text-[var(--destructive-foreground)]">
                    {errors.password.message}
                  </p>
                ) : null}
              </div>

              <Button
                type="submit"
                size="lg"
                className="h-12 w-full rounded-xl font-semibold shadow-[var(--app-shadow-card)]"
                disabled={isLoading || isPasskeyLoading}
              >
                <span>
                  {isLoading ? loginText.submitting : loginText.submit}
                </span>

                {!isLoading ? <ArrowLeft className="size-4" /> : null}
              </Button>

              <div className="flex items-center gap-3 text-xs text-muted-foreground">
                <span className="h-px flex-1 bg-border" />
                یا
                <span className="h-px flex-1 bg-border" />
              </div>

              <Button
                type="button"
                size="lg"
                variant="outline"
                className="h-12 w-full rounded-xl bg-card font-semibold text-[var(--app-link)] hover:bg-muted"
                disabled={isLoading || isPasskeyLoading}
                onClick={() => void onPasskeyLogin()}
              >
                <Fingerprint className={`size-5 ${isPasskeyLoading ? "animate-pulse" : ""}`} />
                {isPasskeyLoading ? "در حال بررسی Passkey..." : "ورود با Passkey"}
              </Button>

              <div className="rounded-xl border border-border bg-muted/70 px-4 py-3 text-center text-xs leading-5 text-muted-foreground">
                برای ورود، Passkey ذخیره‌شده روی همین دستگاه یا حساب ابری خود را انتخاب کنید.
              </div>
            </form>
          </div>
        </div>

        <p className="text-center text-xs text-muted-foreground">
          {loginText.accessNotice}
        </p>
      </section>

      <section className="relative hidden min-h-svh overflow-hidden bg-[var(--nav-bg)] p-12 text-[var(--nav-text)] lg:flex xl:p-16">
        <div className="pointer-events-none absolute inset-0">
          <div className="absolute -start-24 top-24 size-80 rounded-full bg-[var(--app-primary)]/20 blur-3xl" />
          <div className="absolute -bottom-20 end-0 size-96 rounded-full bg-[var(--info)]/15 blur-3xl" />

          <div
            className="absolute inset-0 opacity-[0.08]"
            style={{
              backgroundImage:
                "linear-gradient(color-mix(in srgb, var(--nav-text) 12%, transparent) 1px, transparent 1px), linear-gradient(90deg, color-mix(in srgb, var(--nav-text) 12%, transparent) 1px, transparent 1px)",
              backgroundSize: "36px 36px",
            }}
          />
        </div>

        <div className="relative flex w-full flex-col justify-between">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-[color-mix(in_srgb,var(--nav-text)_15%,transparent)] bg-[color-mix(in_srgb,var(--nav-text)_10%,transparent)] px-3 py-1.5 text-xs text-[color-mix(in_srgb,var(--nav-text)_80%,transparent)] backdrop-blur">
              <Sparkles className="size-3.5" />
              {loginText.hero.badge}
            </div>

            <div className="mt-12 max-w-xl">
              <h2 className="text-4xl font-bold leading-[1.35] xl:whitespace-nowrap xl:text-5xl">
                {loginText.hero.headline}
              </h2>
            </div>
          </div>

          <div className="grid gap-3">
            {loginText.hero.highlights.map((item) => (
              <div
                key={item}
                className="flex items-center gap-3 rounded-2xl border border-[color-mix(in_srgb,var(--nav-text)_10%,transparent)] bg-[color-mix(in_srgb,var(--nav-text)_7%,transparent)] px-4 py-4 backdrop-blur"
              >
                <CheckCircle2 className="size-5 shrink-0 text-[var(--info)]" />
                <span className="text-sm text-[color-mix(in_srgb,var(--nav-text)_85%,transparent)]">{item}</span>
              </div>
            ))}
          </div>
        </div>
      </section>
    </main>
  )
}
