import { useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { Link } from "react-router-dom"
import { toast } from "sonner"
import { Button } from "@workspace/ui/components/button"
import { ConfirmDialog } from "@/components/shared/ConfirmDialog"
import { internalRequestApi } from "@/features/customerRequests/customerRequests.api"
import { getApiErrorMessage } from "@/lib/apiResponse"
import { useAuthStore } from "@/store/authStore"
import type { Task } from "../types/task.types"

export function TaskRequestLinks({ task }: { task: Task }) {
  const canUnlink = useAuthStore(state => Boolean(state.user?.permissions.includes("customer-request:link")))
  const [target, setTarget] = useState<NonNullable<Task["customerRequests"]>[number] | null>(null)
  const client = useQueryClient()
  const unlink = useMutation({
    mutationFn: (request: NonNullable<Task["customerRequests"]>[number]) => internalRequestApi.unlink(request.id, request.linkId, "حذف پیوند از جزئیات کار"),
    onSuccess: (_, request) => {
      setTarget(null)
      toast.success("پیوند حذف شد؛ خود کار و درخواست حفظ شدند.")
      void client.invalidateQueries({ queryKey: ["tasks"] })
      void client.invalidateQueries({ queryKey: ["customer-request-links", request.id] })
      void client.invalidateQueries({ queryKey: ["customer-request-triage-history", request.id] })
      void client.invalidateQueries({ queryKey: ["customer-request-timeline", request.id] })
    },
    onError: error => toast.error(getApiErrorMessage(error, "حذف پیوند انجام نشد.")),
  })
  return <>
    {task.customerRequests?.map(request => <div key={request.linkId} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3">
      <div className="min-w-0"><p className="mb-1 text-xs text-muted-foreground">درخواست مشتری مرتبط</p><Link className="break-words text-sm font-semibold text-primary hover:underline" to={`/customer-requests/${request.id}`}>{request.trackingNumber ? `${request.trackingNumber} — ` : ""}{request.title}</Link></div>
      {canUnlink && request.linkId ? <Button type="button" size="sm" variant="ghost" disabled={unlink.isPending} onClick={() => setTarget(request)}>حذف پیوند</Button> : null}
    </div>)}
    <ConfirmDialog open={Boolean(target)} onOpenChange={open => { if (!open) setTarget(null) }} title="حذف پیوند درخواست" description={`فقط ارتباط با درخواست «${target?.title ?? ""}» حذف می‌شود؛ خود کار و درخواست باقی می‌مانند.`} confirmLabel="حذف پیوند" isPending={unlink.isPending} onConfirm={() => { if (target) unlink.mutate(target) }} />
  </>
}
