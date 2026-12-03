import { useEffect, type ReactNode } from "react"
import { refreshPortalSession, subscribePortalSessionEvents } from "./portalAuth.api"
import { usePortalAuthStore } from "./portalAuth.store"
export function PortalSessionBoundary({ children }: { children: ReactNode }) {
  const status = usePortalAuthStore((s) => s.status)
  useEffect(() => { try { return subscribePortalSessionEvents() } catch { usePortalAuthStore.getState().setStatus("error") } }, [])
  useEffect(() => {
    if (status !== "loading") return
    const revision = usePortalAuthStore.getState().revision
    void refreshPortalSession().catch(() => { const state = usePortalAuthStore.getState(); if (state.revision === revision && state.status === "loading") state.clear() })
  }, [status])
  if (status === "error") return <div dir="rtl" className="p-8 text-center">هماهنگی امن نشست در این مرورگر ممکن نیست؛ دسترسی ذخیره‌سازی و Web Locks را بررسی و صفحه را تازه‌سازی کنید.</div>
  if (status === "loading") return <div className="grid min-h-svh place-items-center">در حال بررسی نشست پرتال…</div>
  return children
}
