import { Button } from "@workspace/ui/components/button"
import { normalizeAppError } from "@/lib/appError"

export function PortalQueryState({ query }: { query: { isPending: boolean; isError: boolean; error: unknown; refetch: () => unknown } }) {
  if (query.isPending) return <div role="status" aria-label="در حال دریافت اطلاعات" className="grid animate-pulse gap-3">{[1, 2, 3].map(id => <div key={id} className="h-20 rounded-xl bg-muted" />)}</div>
  if (!query.isError) return null
  const error = normalizeAppError(query.error)
  return <div role="alert" className="grid justify-items-start gap-3 rounded-xl border p-5"><p>{error.status === 403 ? "اجازه دسترسی به این بخش را ندارید." : error.status === 404 ? "اطلاعات موردنظر یافت نشد." : error.message}</p><Button variant="outline" onClick={() => query.refetch()}>تلاش مجدد</Button></div>
}
