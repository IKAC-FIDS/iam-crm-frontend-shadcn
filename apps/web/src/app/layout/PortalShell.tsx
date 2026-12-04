import { useEffect, useState } from "react"
import { Building2, ChevronRight, LogOut, Menu, PanelRightClose } from "lucide-react"
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom"
import { toast } from "sonner"
import { Button } from "@workspace/ui/components/button"
import { Dialog, DialogContent, DialogTitle } from "@workspace/ui/components/dialog"
import { listPortalCompanies, logoutPortal, switchPortalCompany } from "@/features/portalAuth/portalAuth.api"
import { usePortalAuthStore, usePortalQueryScope } from "@/features/portalAuth/portalAuth.store"
import { portalNavigation } from "@/features/portalAuth/portalNavigation"
import { getApiErrorMessage } from "@/lib/apiResponse"
import { PortalNotificationCenter } from "@/features/portalAuth/PortalNotificationCenter"

export function PortalShell() {
  const user = usePortalAuthStore(s => s.user), company = usePortalAuthStore(s => s.activeCompany), companies = usePortalAuthStore(s => s.companies)
  const navigate = useNavigate(), location = useLocation(), scope = usePortalQueryScope()
  const [collapsed, setCollapsed] = useState(false), [mobileOpen, setMobileOpen] = useState(false), [pending, setPending] = useState(false)
  useEffect(() => { void listPortalCompanies().catch(() => toast.error("دریافت شرکت‌ها انجام نشد")) }, [scope])
  const items = portalNavigation.filter(item => !item.admin || company?.role === "CUSTOMER_ADMIN")
  const title = [...items].reverse().find(item => location.pathname.startsWith(item.path))?.title ?? "پرتال مشتریان"
  const navigation = (compact = false) => <nav aria-label="بخش‌های پرتال" className="grid gap-2">{items.map(item => <NavLink key={item.path} to={item.path} title={compact ? item.title : undefined} onClick={() => setMobileOpen(false)} className={({ isActive }) => `flex items-center gap-3 rounded-xl px-3 py-3 text-sm transition ${isActive ? "bg-[var(--app-primary-soft)] font-bold text-[var(--app-primary)]" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}><item.icon className="size-5 shrink-0" /><span className={compact ? "sr-only" : ""}>{item.title}</span></NavLink>)}</nav>
  async function changeCompany(id: string) {
    setPending(true)
    try { await switchPortalCompany(id); navigate("/portal/home") }
    catch (error) { toast.error(getApiErrorMessage(error, "تغییر شرکت انجام نشد")) }
    finally { setPending(false) }
  }
  async function logout() {
    setPending(true)
    try { await logoutPortal(); navigate("/portal/login") }
    catch { toast.error("خروج سمت سرور تأیید نشد؛ اتصال و قابلیت‌های امنیتی مرورگر را بررسی کنید") }
    finally { setPending(false) }
  }
  return <div dir="rtl" className="flex min-h-svh bg-background">
    <aside className={`sticky top-0 hidden h-svh shrink-0 flex-col gap-6 border-e bg-card p-3 transition-[width] lg:flex ${collapsed ? "w-20" : "w-64"}`}>
      <Link to="/portal/home" className="flex items-center gap-3 px-2 py-3"><img src="/neshane-logo.png" alt="نشان" className="size-9 shrink-0 object-contain" />{!collapsed ? <span className="text-sm font-bold">پرتال مشتریان نشان</span> : null}</Link>
      {navigation(collapsed)}
      <Button variant="ghost" className="mt-auto" aria-label={collapsed ? "بازکردن نوار کناری" : "جمع‌کردن نوار کناری"} onClick={() => setCollapsed(value => !value)}><PanelRightClose className="size-4" />{!collapsed ? "جمع‌کردن منو" : null}</Button>
    </aside>
    <div className="min-w-0 flex-1">
      <header className="sticky top-0 z-30 flex flex-wrap items-center gap-3 border-b bg-card/95 px-4 py-3 backdrop-blur sm:px-6">
        <Button size="icon" variant="ghost" className="lg:hidden" aria-label="بازکردن منوی پرتال" onClick={() => setMobileOpen(true)}><Menu /></Button>
        <div className="me-auto"><p className="text-xs text-muted-foreground">پرتال مشتریان</p><p className="text-sm font-bold">{title}</p></div>
        {companies.length > 1 ? <select aria-label="شرکت فعال" className="h-10 max-w-56 rounded-xl border bg-background px-3 text-sm" disabled={pending} value={company?.companyId} onChange={event => void changeCompany(event.target.value)}>{companies.map(item => <option key={item.membershipId} value={item.companyId}>{item.brandName || item.legalName}</option>)}</select> : <span className="flex items-center gap-2 text-sm"><Building2 className="size-4" />{company?.brandName || company?.legalName}</span>}
        <PortalNotificationCenter key={scope} />
        <details className="relative"><summary className="cursor-pointer rounded-xl border px-3 py-2 text-sm">{user?.fullName}</summary><div className="absolute end-0 z-40 mt-2 grid min-w-48 gap-2 rounded-xl border bg-card p-3 shadow-lg"><Link to="/portal/account" className="p-2 text-sm">حساب و امنیت</Link><Button variant="ghost" disabled={pending} onClick={() => void logout()}><LogOut className="size-4" />خروج</Button></div></details>
      </header>
      <main className="mx-auto max-w-7xl p-4 sm:p-6"><div className="mb-5 flex items-center gap-2 text-xs text-muted-foreground"><Link to="/portal/home">پرتال</Link><ChevronRight className="size-3" /><span>{title}</span></div><Outlet key={scope} context={{ user, company }} /></main>
    </div>
    <Dialog open={mobileOpen} onOpenChange={setMobileOpen}><DialogContent dir="rtl" className="fixed inset-y-0 start-auto end-0 h-svh max-h-svh w-72 translate-x-0 translate-y-0 rounded-none p-5 rtl:translate-x-0"><DialogTitle className="mb-6">پرتال مشتریان نشان</DialogTitle>{navigation()}</DialogContent></Dialog>
  </div>
}
