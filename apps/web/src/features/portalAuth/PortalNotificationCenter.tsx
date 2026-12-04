import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { Link } from "react-router-dom"
import { Bell } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@workspace/ui/components/button"
import { ResponsiveModal } from "@/components/shared/ResponsiveModal"
import { getApiErrorMessage, unwrapApiResponse } from "@/lib/apiResponse"
import { portalApi } from "./portalAuth.api"
import { usePortalQueryScope } from "./portalAuth.store"
import { PortalQueryState } from "./PortalQueryState"

export function PortalNotificationCenter() {
  const scope = usePortalQueryScope(), [open, setOpen] = useState(false), [page, setPage] = useState(1), [pending, setPending] = useState(false)
  const count = useQuery({ queryKey: ["portal-notifications-count", scope], queryFn: async () => unwrapApiResponse<{ unreadCount: number }>((await portalApi.get("/portal/notifications/unread-count")).data), refetchInterval: 30000 })
  const list = useQuery({ queryKey: ["portal-notifications", scope, page], enabled: open, queryFn: async () => unwrapApiResponse<{ data: Array<{ id: string; requestId: string; title: string; createdAt: string; readAt: string | null }>; meta: { hasNext: boolean } }>((await portalApi.get("/portal/notifications", { params: { page, limit: 20 } })).data), refetchInterval: open ? 30000 : false })
  async function mark(id?: string) {
    if (pending) return
    setPending(true)
    try { await portalApi.post(id ? `/portal/notifications/${id}/read` : "/portal/notifications/read-all"); await Promise.all([count.refetch(), list.refetch()]) }
    catch (error) { toast.error(getApiErrorMessage(error, "ثبت خواندن اعلان انجام نشد")) }
    finally { setPending(false) }
  }
  return <>
    <Button size="sm" variant="outline" aria-label={`اعلان‌های پرتال؛ ${count.data?.unreadCount ?? 0} خوانده‌نشده`} onClick={() => setOpen(true)}><Bell className="size-4" /><span>{(count.data?.unreadCount ?? 0).toLocaleString("fa-IR")}</span></Button>
    <ResponsiveModal open={open} onClose={() => setOpen(false)} title="اعلان‌های پرتال" icon={Bell}>
      <div className="grid gap-3"><Button variant="outline" disabled={pending || !count.data?.unreadCount} onClick={() => void mark()}>خواندن همه اعلان‌ها</Button><PortalQueryState query={list} />
        {list.data?.data.map(notification => <article key={notification.id} className={`grid gap-2 rounded-xl border p-3 ${!notification.readAt ? "bg-[var(--app-primary-soft)]" : ""}`}><Link to={`/portal/requests/${notification.requestId}`} onClick={() => { setOpen(false); void mark(notification.id) }} className="text-sm font-bold">{notification.title}</Link><time className="text-xs text-muted-foreground">{new Date(notification.createdAt).toLocaleString("fa-IR")}</time>{!notification.readAt ? <Button size="sm" variant="ghost" disabled={pending} onClick={() => void mark(notification.id)}>خواندم</Button> : null}</article>)}
        {list.isSuccess && !list.data.data.length ? <p className="p-4 text-sm text-muted-foreground">اعلانی وجود ندارد.</p> : null}
        <div className="flex gap-2"><Button variant="outline" disabled={page <= 1 || list.isFetching} onClick={() => setPage(value => value - 1)}>قبلی</Button><Button variant="outline" disabled={!list.data?.meta.hasNext || list.isFetching} onClick={() => setPage(value => value + 1)}>بعدی</Button></div>
      </div>
    </ResponsiveModal>
  </>
}
