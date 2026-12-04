import { useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { Link } from "react-router-dom"
import { toast } from "sonner"
import { Button } from "@workspace/ui/components/button"
import { ConfirmDialog } from "@/components/shared/ConfirmDialog"
import { getApiErrorMessage } from "@/lib/apiResponse"
import { useAuthStore } from "@/store/authStore"
import { internalRequestApi } from "./customerRequests.api"

export type LinkedCustomerRequest = { id: string; linkId: string; title: string; trackingNumber: string | null; companyId: string; status: string }

export function LinkedCustomerRequests({ requests }: { requests?: LinkedCustomerRequest[] }) {
  const canUnlink = useAuthStore(state => Boolean(state.user?.permissions.includes("customer-request:link")))
  const [target, setTarget] = useState<LinkedCustomerRequest | null>(null)
  const client = useQueryClient()
  const unlink = useMutation({
    mutationFn: (request: LinkedCustomerRequest) => internalRequestApi.unlink(request.id, request.linkId, "حذف پیوند از جزئیات رکورد CRM"),
    onSuccess: (_, request) => {
      setTarget(null)
      toast.success("پیوند حذف شد؛ خود رکورد و درخواست حفظ شدند.")
      for (const key of [["tasks"], ["opportunities"], ["technical-center"], ["customer-request-links", request.id], ["customer-request-triage-history", request.id], ["customer-request-timeline", request.id]]) void client.invalidateQueries({ queryKey: key })
    },
    onError: error => toast.error(getApiErrorMessage(error, "حذف پیوند انجام نشد.")),
  })
  if (!requests?.length) return null
  return <section className="space-y-3 rounded-xl border p-4" aria-label="درخواست‌های مشتری مرتبط">
    <h3 className="text-sm font-bold">درخواست‌های مشتری مرتبط</h3>
    {requests.map(request => <div key={request.linkId} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3">
      <Link className="min-w-0 break-words text-sm font-semibold text-primary hover:underline" to={`/customer-requests/${request.id}`}>{request.trackingNumber ? `${request.trackingNumber} — ` : ""}{request.title}</Link>
      {canUnlink && request.linkId ? <Button type="button" size="sm" variant="ghost" disabled={unlink.isPending} onClick={() => setTarget(request)}>حذف پیوند</Button> : null}
    </div>)}
    <ConfirmDialog open={Boolean(target)} onOpenChange={open => { if (!open) setTarget(null) }} title="حذف پیوند درخواست" description={`فقط ارتباط با درخواست «${target?.title ?? ""}» حذف می‌شود؛ خود رکورد و درخواست باقی می‌مانند.`} confirmLabel="حذف پیوند" isPending={unlink.isPending} onConfirm={() => { if (target) unlink.mutate(target) }} />
  </section>
}
