import { useMemo, useState, type KeyboardEvent } from "react"
import {
  AlertCircle,
  ArrowLeft,
  ArrowUpRight,
  Clock,
  MessageCircleQuestion,
  RefreshCw,
  Sparkles,
} from "lucide-react"

import { Button } from "@workspace/ui/components/button"
import { cn } from "@workspace/ui/lib/utils"

import { StatusBadge } from "@/components/shared/StatusBadge"
import { SurfaceCard } from "@/components/shared/SurfaceCard"

import type {
  CollaborationAttentionItem,
  CollaborationAttentionResponse,
} from "../types/collaboration.types"
import { formatWaitingMinutes } from "../utils/collaborationModel"

const numberFormatter = new Intl.NumberFormat("fa-IR", {
  maximumFractionDigits: 0,
})

type AttentionFilter = "ALL" | "UNANSWERED_QUESTION" | "UNREAD_CHANNEL"

const filters: Array<{ value: AttentionFilter; label: string }> = [
  { value: "ALL", label: "همه" },
  { value: "UNANSWERED_QUESTION", label: "پرسش‌های بی‌پاسخ" },
  { value: "UNREAD_CHANNEL", label: "کانال‌های خوانده‌نشده" },
]

function itemExcerpt(item: CollaborationAttentionItem) {
  if (item.kind === "UNANSWERED_QUESTION") {
    return item.excerpt || "پرسش بدون متن"
  }
  return item.lastMessage?.preview || "پیام جدیدی در این کانال ثبت شده است"
}

export function CollaborationAttentionPanel({
  data,
  isLoading,
  isError,
  onRetry,
  onOpenItem,
  className,
}: {
  data?: CollaborationAttentionResponse
  isLoading?: boolean
  isError?: boolean
  onRetry: () => void
  onOpenItem: (item: CollaborationAttentionItem) => void
  className?: string
}) {
  const [filter, setFilter] = useState<AttentionFilter>("ALL")
  const items = useMemo(() => data?.items ?? [], [data?.items])
  const quickLook = useMemo(
    () => items.find((item) => item.kind === "UNANSWERED_QUESTION") ?? null,
    [items]
  )
  const visibleItems = useMemo(
    () =>
      filter === "ALL"
        ? items
        : items.filter((item) => item.kind === filter),
    [filter, items]
  )
  const totals = data?.totals
  const counts: Record<AttentionFilter, number | undefined> = {
    ALL: totals?.total,
    UNANSWERED_QUESTION: totals?.unansweredQuestions,
    UNREAD_CHANNEL: totals?.unreadChannels,
  }
  const firstVisible = visibleItems[0]

  return (
    <div className={cn("grid min-w-0 gap-3", className)}>
      <SurfaceCard className="flex min-h-0 min-w-0 flex-col overflow-hidden">
        <div className="flex items-start justify-between gap-2 p-3 pb-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h2 className="text-sm font-bold text-[var(--app-heading)]">
                میز توجه
              </h2>
              {totals ? (
                <StatusBadge size="xs" tone="primary" dot={false}>
                  {numberFormatter.format(totals.total)} مورد
                </StatusBadge>
              ) : null}
            </div>
            <p className="mt-0.5 line-clamp-1 text-[10px] text-[var(--app-text-secondary)]">
              مواردی که امروز منتظر شما هستند
            </p>
          </div>
        </div>
        <div
          role="tablist"
          aria-label="فیلتر میز توجه"
          className="mx-3 mb-2 flex max-w-full items-center gap-0.5 overflow-x-auto rounded-xl border border-[var(--app-divider)] bg-[var(--app-background)] p-0.5"
        >
          {filters.map((item, index) => {
            const count = counts[item.value]
            const selected = filter === item.value
            return (
              <Button
                key={item.value}
                id={`collaboration-attention-tab-${item.value}`}
                type="button"
                role="tab"
                size="sm"
                variant="ghost"
                aria-selected={selected}
                aria-controls="collaboration-attention-list"
                tabIndex={selected ? 0 : -1}
                className={cn(
                  "h-7 min-w-0 flex-1 gap-1 rounded-lg px-2 text-[10px]",
                  selected
                    ? "bg-[var(--app-surface)] text-[var(--app-primary)] shadow-[var(--app-shadow-card)] hover:bg-[var(--app-surface)]"
                    : "text-[var(--app-text-secondary)] hover:bg-[var(--app-background)] hover:text-[var(--app-heading)]"
                )}
                onClick={() => setFilter(item.value)}
                onKeyDown={(event: KeyboardEvent<HTMLButtonElement>) => {
                  if (
                    event.key !== "ArrowRight" &&
                    event.key !== "ArrowLeft" &&
                    event.key !== "Home" &&
                    event.key !== "End"
                  ) {
                    return
                  }
                  event.preventDefault()
                  const nextIndex =
                    event.key === "Home"
                      ? 0
                      : event.key === "End"
                        ? filters.length - 1
                        : event.key === "ArrowRight"
                          ? (index - 1 + filters.length) % filters.length
                          : (index + 1) % filters.length
                  const next = filters[nextIndex]
                  setFilter(next.value)
                  document
                    .getElementById(`collaboration-attention-tab-${next.value}`)
                    ?.focus()
                }}
              >
                <span className="truncate">{item.label}</span>
                {count !== undefined ? (
                  <span className="shrink-0 tabular-nums">
                    ({numberFormatter.format(count)})
                  </span>
                ) : null}
              </Button>
            )
          })}
        </div>

        <div
          id="collaboration-attention-list"
          role="tabpanel"
          aria-label="موارد نیازمند توجه"
          className="app-scrollbar min-h-0 max-h-72 overflow-y-auto overscroll-contain px-2.5 pb-2"
        >
          {isLoading && !items.length ? (
            <div className="grid gap-2 py-1">
              <div className="h-14 animate-pulse rounded-xl bg-[var(--secondary)]/60 motion-reduce:animate-none" />
              <div className="h-14 animate-pulse rounded-xl bg-[var(--secondary)]/40 motion-reduce:animate-none" />
            </div>
          ) : isError ? (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--destructive)]/20 bg-[var(--destructive-soft)]/50 px-3 py-2 text-[11px] text-[var(--destructive-foreground)]">
              <span className="flex items-center gap-1.5">
                <AlertCircle className="size-3.5" aria-hidden="true" />
                دریافت میز توجه ناموفق بود.
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 gap-1 rounded-lg px-2 text-[11px]"
                onClick={onRetry}
              >
                <RefreshCw className="size-3" aria-hidden="true" />
                تلاش دوباره
              </Button>
            </div>
          ) : visibleItems.length ? (
            <div className="grid gap-1.5">
              {visibleItems.map((item) => {
                const waiting = formatWaitingMinutes(item.waitingMinutes)
                const question = item.kind === "UNANSWERED_QUESTION"
                return (
                  <Button
                    key={item.id}
                    type="button"
                    variant="ghost"
                    className={cn(
                      "h-auto w-full justify-start gap-2 rounded-xl border border-[var(--app-divider)] border-s-[3px] bg-[var(--app-surface)] px-2.5 py-2 text-start font-normal hover:bg-[var(--app-background)]",
                      question
                        ? "border-s-[var(--warning)]"
                        : "border-s-[var(--app-primary)]"
                    )}
                    onClick={() => onOpenItem(item)}
                  >
                    <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-[var(--app-background)] text-[var(--app-primary)]">
                      {question ? (
                        <MessageCircleQuestion
                          className="size-3.5"
                          aria-hidden="true"
                        />
                      ) : (
                        <AlertCircle
                          className="size-3.5"
                          aria-hidden="true"
                        />
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex min-w-0 flex-wrap items-center gap-1.5">
                        <span className="truncate text-xs font-semibold text-[var(--app-heading)]">
                          {item.channelName}
                        </span>
                        {question ? (
                          <StatusBadge size="xs" tone="warning" dot={false}>
                            پاسخ داده نشده
                          </StatusBadge>
                        ) : item.unreadCount > 0 ? (
                          <StatusBadge size="xs" tone="success" dot={false}>
                            {numberFormatter.format(item.unreadCount)} تازه
                          </StatusBadge>
                        ) : null}
                        {waiting ? (
                          <span className="ms-auto inline-flex items-center gap-1 text-[10px] text-[var(--app-text-secondary)] tabular-nums">
                            <Clock className="size-2.5" aria-hidden="true" />
                            {waiting}
                          </span>
                        ) : null}
                      </span>
                      <span className="mt-0.5 line-clamp-2 block text-[11px] leading-5 text-[var(--app-text-secondary)]">
                        {itemExcerpt(item)}
                      </span>
                      <span className="mt-0.5 flex items-center justify-between gap-2 text-[10px] text-[var(--app-text-secondary)]">
                        <span className="truncate">
                          {item.topicName}
                          {question && item.author
                            ? ` · ${item.author.fullName}`
                            : ""}
                        </span>
                        <ArrowLeft
                          className="size-3 shrink-0"
                          aria-hidden="true"
                        />
                      </span>
                    </span>
                  </Button>
                )
              })}
            </div>
          ) : (
            <div className="grid min-h-24 place-items-center rounded-xl border border-dashed border-[var(--app-divider)] px-3 text-center text-[11px] text-[var(--app-text-secondary)]">
              {filter === "UNANSWERED_QUESTION"
                ? "پرسش بی‌پاسخی در میز توجه نیست."
                : filter === "UNREAD_CHANNEL"
                  ? "کانال خوانده‌نشده‌ای وجود ندارد."
                  : "فعلاً موردی برای توجه نیست."}
            </div>
          )}
        </div>

        {firstVisible ? (
          <div className="border-t border-[var(--app-divider)] p-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-8 w-full justify-between rounded-lg px-2 text-[11px] text-[var(--app-text-secondary)]"
              onClick={() => onOpenItem(firstVisible)}
            >
              باز کردن کانال
              <ArrowLeft className="size-3.5" aria-hidden="true" />
            </Button>
          </div>
        ) : null}
      </SurfaceCard>

      <SurfaceCard className="min-w-0 overflow-hidden">
        <div className="flex items-center justify-between gap-2 p-3 pb-2">
          <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[var(--app-heading)]">
            <Sparkles
              className="size-3.5 text-[var(--app-primary)]"
              aria-hidden="true"
            />
            نگاه سریع
          </span>
          {quickLook ? (
            <StatusBadge size="xs" tone="warning" dot={false}>
              نیازمند پاسخ
            </StatusBadge>
          ) : null}
        </div>
        {quickLook ? (
          <div className="px-3 pb-3">
            <p className="rounded-xl border border-[var(--warning)]/25 bg-[var(--warning-light)]/35 p-2.5 text-xs leading-6 font-semibold text-[var(--app-heading)]">
              {quickLook.excerpt}
            </p>
            <p className="mt-2 text-[10px] text-[var(--app-text-secondary)]">
              {quickLook.channelName}
              {quickLook.topicName ? ` · ${quickLook.topicName}` : ""}
            </p>
            <div className="mt-2 flex items-center justify-between gap-2 text-[10px] text-[var(--app-text-secondary)]">
              <span className="truncate">
                {quickLook.author?.fullName || "کاربر"}
                {quickLook.waitingMinutes != null
                  ? ` · ${formatWaitingMinutes(quickLook.waitingMinutes)}`
                  : ""}
              </span>
              <Button
                type="button"
                size="sm"
                className="h-7 shrink-0 gap-1 rounded-lg px-2.5 text-[10px]"
                onClick={() => onOpenItem(quickLook)}
              >
                ورود به حالت تمرکز
                <ArrowUpRight className="size-3" aria-hidden="true" />
              </Button>
            </div>
          </div>
        ) : (
          <p className="px-3 pb-3 text-[11px] leading-5 text-[var(--app-text-secondary)]">
            پرسش بی‌پاسخی برای نگاه سریع وجود ندارد.
          </p>
        )}
      </SurfaceCard>
    </div>
  )
}
