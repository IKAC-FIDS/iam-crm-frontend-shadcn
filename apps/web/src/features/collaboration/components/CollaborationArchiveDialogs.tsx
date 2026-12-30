import { useState } from "react"
import {
  Archive,
  ArchiveRestore,
  Hash,
  LockKeyhole,
  RefreshCw,
} from "lucide-react"
import { toast } from "sonner"

import { Button } from "@workspace/ui/components/button"

import { ConfirmDialog } from "@/components/shared/ConfirmDialog"
import { EmptyState } from "@/components/shared/EmptyState"
import { ErrorState } from "@/components/shared/ErrorState"
import { LoadingState } from "@/components/shared/LoadingState"
import { ResponsiveModal } from "@/components/shared/ResponsiveModal"
import { StatusBadge } from "@/components/shared/StatusBadge"
import { getApiErrorMessage } from "@/lib/apiResponse"
import { formatJalaliDateTime } from "@/lib/date/jalali"

import {
  useCollaborationArchived,
  useCollaborationChannelSummary,
  useCollaborationMutations,
} from "../hooks/useCollaboration"
import type {
  CollaborationChannel,
  CollaborationTopicCategory,
} from "../types/collaboration.types"
import { getCollaborationCategoryLabel } from "../utils/collaborationModel"

const numberFormatter = new Intl.NumberFormat("fa-IR", {
  maximumFractionDigits: 0,
})

export function ChannelArchiveConfirmDialog({
  channel,
  pending,
  onClose,
  onConfirm,
}: {
  channel: CollaborationChannel | null
  pending: boolean
  onClose: () => void
  onConfirm: () => void | Promise<void>
}) {
  const summary = useCollaborationChannelSummary(
    channel?.id ?? "",
    Boolean(channel)
  )
  const data = summary.data
  const stats = [
    {
      label: "پیام‌ها",
      value: data ? numberFormatter.format(data.messageCount) : "—",
    },
    {
      label: "خوانده‌نشده",
      value: data ? numberFormatter.format(data.unreadCount) : "—",
    },
    {
      label: "فایل‌ها و لینک‌ها",
      value: data ? numberFormatter.format(data.artifactCounts.total) : "—",
    },
    {
      label: "پرسش بی‌پاسخ",
      value: data ? numberFormatter.format(data.openQuestionCount) : "—",
    },
  ]
  return (
    <ConfirmDialog
      open={Boolean(channel)}
      onOpenChange={(open) => {
        if (!open && !pending) onClose()
      }}
      title={`بایگانی کانال «${channel?.name ?? ""}»؟`}
      description="کانال از فهرست فعال خارج می‌شود؛ سابقه گفتگو حذف نخواهد شد و از بخش بایگانی‌ها قابل بازیابی است."
      confirmLabel="بایگانی کانال"
      tone="danger"
      isPending={pending}
      onConfirm={onConfirm}
    >
      <div className="grid gap-2">
        {summary.isError ? (
          <div className="flex items-center justify-between gap-2 rounded-lg border border-[var(--destructive)]/20 bg-[var(--destructive-soft)]/50 px-3 py-2 text-[11px] text-[var(--destructive-foreground)]">
            <span>دریافت آمار این کانال ناموفق بود.</span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 gap-1 rounded-lg px-2 text-[11px]"
              onClick={() => void summary.refetch()}
            >
              <RefreshCw className="size-3" aria-hidden="true" />
              تلاش دوباره
            </Button>
          </div>
        ) : null}
        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {stats.map((item) => (
            <div
              key={item.label}
              className="rounded-xl border border-[var(--app-divider)] bg-[var(--app-background)]/55 p-2.5 text-center"
            >
              <dt className="text-[10px] text-[var(--app-text-secondary)]">
                {item.label}
              </dt>
              <dd className="mt-1 text-sm font-bold text-[var(--app-heading)] tabular-nums">
                {item.value}
              </dd>
            </div>
          ))}
        </dl>
        {summary.isLoading ? (
          <p className="text-center text-[10px] text-[var(--app-text-secondary)]">
            در حال دریافت آمار کانال...
          </p>
        ) : null}
      </div>
    </ConfirmDialog>
  )
}

export function ArchivedChannelsDialog({
  open,
  category,
  onClose,
}: {
  open: boolean
  category?: CollaborationTopicCategory
  onClose: () => void
}) {
  const archived = useCollaborationArchived(open)
  const mutations = useCollaborationMutations()
  const [restoreId, setRestoreId] = useState<string | null>(null)

  async function restore(channelId: string) {
    setRestoreId(channelId)
    try {
      await mutations.restoreChannel.mutateAsync(channelId)
      toast.success("کانال بازیابی شد.")
    } catch (error) {
      toast.error(getApiErrorMessage(error, "بازیابی کانال انجام نشد."))
    } finally {
      setRestoreId(null)
    }
  }

  const channels = (archived.data ?? []).filter(
    (channel) => !category || channel.topic.category === category
  )

  return (
    <ResponsiveModal
      open={open}
      onClose={onClose}
      title="بایگانی‌ها"
      description="کانال‌های بایگانی‌شده و امکان بازیابی آن‌ها"
      icon={Archive}
      size="md"
    >
      <div className="grid gap-3">
        {archived.isLoading ? (
          <LoadingState rows={4} />
        ) : archived.isError ? (
          <ErrorState
            title="دریافت بایگانی‌ها ناموفق بود"
            description="لطفاً دوباره تلاش کنید."
            retryLabel="تلاش دوباره"
            onRetry={() => void archived.refetch()}
          />
        ) : channels.length ? (
          <div className="grid gap-2">
            {channels.map((channel) => {
              const restoring = restoreId === channel.id
              return (
                <article
                  key={channel.id}
                  className="flex min-w-0 flex-wrap items-start justify-between gap-3 rounded-xl border border-[var(--app-divider)] bg-[var(--app-surface)] p-3"
                >
                  <div className="flex min-w-0 flex-1 items-start gap-2.5">
                    <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[var(--app-primary-soft)] text-[var(--app-primary)]">
                      {channel.visibility === "PRIVATE" ? (
                        <LockKeyhole
                          className="size-4"
                          aria-hidden="true"
                        />
                      ) : (
                        <Hash className="size-4" aria-hidden="true" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h3
                          className="truncate text-xs font-bold text-[var(--app-heading)]"
                          title={channel.name}
                        >
                          {channel.name}
                        </h3>
                        <StatusBadge size="xs" tone="neutral" dot={false}>
                          {channel.visibility === "PRIVATE"
                            ? "خصوصی"
                            : "عمومی"}
                        </StatusBadge>
                      </div>
                      <p className="mt-0.5 text-[11px] text-[var(--app-text-secondary)]">
                        {channel.topic.name} ·{" "}
                        {getCollaborationCategoryLabel(
                          channel.topic.category
                        )}
                      </p>
                      {channel.description ? (
                        <p className="mt-1 line-clamp-2 text-[11px] text-[var(--app-text-secondary)]">
                          {channel.description}
                        </p>
                      ) : null}
                      <p className="mt-1 text-[10px] text-[var(--app-text-secondary)] tabular-nums">
                        بایگانی‌شده در {formatJalaliDateTime(channel.archivedAt)}
                      </p>
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-8 shrink-0 gap-1.5 rounded-lg text-[11px]"
                    disabled={restoring}
                    onClick={() => void restore(channel.id)}
                  >
                    <ArchiveRestore
                      className="size-3.5"
                      aria-hidden="true"
                    />
                    {restoring ? "در حال بازیابی..." : "بازیابی"}
                  </Button>
                </article>
              )
            })}
          </div>
        ) : (
          <EmptyState
            icon={Archive}
            title="کانال بایگانی‌شده‌ای وجود ندارد"
            description="کانال‌هایی که بایگانی می‌کنید اینجا برای بازیابی نمایش داده می‌شوند."
          />
        )}
      </div>
    </ResponsiveModal>
  )
}
