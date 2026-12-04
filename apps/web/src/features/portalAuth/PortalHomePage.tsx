import { useQuery, useQueries } from "@tanstack/react-query"
import { Link } from "react-router-dom"
import { Button } from "@workspace/ui/components/button"
import { portalRequestApi } from "@/features/customerRequests/customerRequests.api"
import { requestStatusFa } from "@/features/customerRequests/customerRequests.presentation"
import { usePortalQueryScope } from "./portalAuth.store"
import { PortalQueryState } from "./PortalQueryState"

export function PortalHomePage() {
  const scope = usePortalQueryScope()
  const recent = useQuery({ queryKey: ["portal-dashboard-recent", scope], queryFn: () => portalRequestApi.list({ limit: 5 }) })
  const services = useQuery({ queryKey: ["portal-dashboard-services", scope], queryFn: portalRequestApi.types })
  const counts = useQueries({ queries: ["SUBMITTED", "UNDER_REVIEW", "IN_PROGRESS", "WAITING_FOR_CUSTOMER"].map(status => ({ queryKey: ["portal-dashboard-count", scope, status], queryFn: () => portalRequestApi.list({ status, limit: 1 }) })) })
  const openCount = counts.every(query => query.isSuccess) ? counts.reduce((sum, query) => sum + (query.data?.meta.total ?? 0), 0) : null
  const actions = useQueries({ queries: [
    { key: "waiting", title: "منتظر اطلاعات شما", params: { status: "WAITING_FOR_CUSTOMER" } },
    { key: "unread", title: "پاسخ‌های خوانده‌نشده", params: { unreadOnly: true } },
    { key: "resolved", title: "نتایج آماده تأیید", params: { status: "RESOLVED" } },
  ].map(item => ({ queryKey: ["portal-dashboard-actions", scope, item.key], queryFn: async () => ({ title: item.title, ...await portalRequestApi.list({ ...item.params, limit: 5 }) }), refetchInterval: 30000 })) })
  return <div className="grid gap-6">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-2xl font-bold">داشبورد مشتریان</h1><p className="mt-2 text-sm text-muted-foreground">خلاصه درخواست‌ها و خدمات قابل دسترسی شرکت فعال</p></div><Button render={<Link to="/portal/requests/new" />}>ثبت درخواست جدید</Button></div>
    <div className="grid gap-3 sm:grid-cols-3">{[{ title: "درخواست‌های باز", value: openCount }, { title: "منتظر پاسخ مشتری", value: counts[3]?.data?.meta.total ?? null }, { title: "خدمات در دسترس", value: services.data?.length ?? null }].map(item => <section key={item.title} className="rounded-2xl border bg-card p-5"><p className="text-sm text-muted-foreground">{item.title}</p><p className="mt-3 text-3xl font-bold">{item.value === null ? "—" : item.value.toLocaleString("fa-IR")}</p></section>)}</div>
    {counts.some(query => query.isError) ? <div role="alert" className="flex items-center gap-3 text-sm">دریافت آمار درخواست‌ها انجام نشد.<Button variant="outline" onClick={() => counts.forEach(query => void query.refetch())}>تلاش مجدد</Button></div> : null}
    <section className="grid gap-3"><h2 className="text-lg font-bold">مرکز اقدامات شما</h2><div className="grid gap-3 lg:grid-cols-3">{actions.map((query, index) => <div key={index} className="grid content-start gap-3 rounded-xl border bg-card p-4"><h3 className="font-semibold">{query.data?.title || ["منتظر اطلاعات شما", "پاسخ‌های خوانده‌نشده", "نتایج آماده تأیید"][index]}</h3><PortalQueryState query={query} />{query.data?.data.map(request => <Link key={request.id} to={`/portal/requests/${request.id}`} className="rounded-lg border p-3 text-sm hover:bg-muted">{request.title}</Link>)}{query.isSuccess && !query.data.data.length ? <p className="text-xs text-muted-foreground">موردی وجود ندارد.</p> : null}</div>)}</div></section>
    <section className="grid gap-3"><h2 className="text-lg font-bold">درخواست‌های اخیر</h2><PortalQueryState query={recent} />{recent.data?.data.map(request => <Link key={request.id} to={`/portal/requests/${request.id}`} className="flex flex-wrap justify-between gap-3 rounded-xl border bg-card p-4"><span>{request.title}</span><span className="text-xs text-muted-foreground">{requestStatusFa[request.status]} — {new Date(request.updatedAt).toLocaleDateString("fa-IR")}</span></Link>)}{recent.isSuccess && !recent.data.data.length ? <p className="rounded-xl border border-dashed p-6 text-sm text-muted-foreground">هنوز درخواستی ثبت نشده است.</p> : null}</section>
    <section className="grid gap-3"><h2 className="text-lg font-bold">خدمات در دسترس</h2><PortalQueryState query={services} /><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{services.data?.map(service => <Link key={service.id} to={`/portal/requests/new?type=${service.id}`} className="rounded-xl border bg-card p-4"><h3 className="font-semibold">{service.displayName}</h3><p className="mt-2 text-xs leading-6 text-muted-foreground">{service.description || "ثبت درخواست خدمت"}</p></Link>)}</div>{services.isSuccess && !services.data.length ? <p className="text-sm text-muted-foreground">خدمت فعالی برای این شرکت تعریف نشده است.</p> : null}</section>
  </div>
}
