import { RefreshCw } from "lucide-react"

import { Button } from "@workspace/ui/components/button"

import { SurfaceCard } from "@/components/shared/SurfaceCard"

import type { CollaborationOverview } from "../types/collaboration.types"
import { CollaborationActivityChart } from "./CollaborationActivityChart"

const numberFormatter = new Intl.NumberFormat("fa-IR", {
  maximumFractionDigits: 0,
})
const dateFormatter = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
  weekday: "long",
  day: "numeric",
  month: "long",
})

function formatDate(value?: string) {
  if (!value) return ""
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ""
  return dateFormatter.format(date)
}

export function CollaborationPulseCard({
  data,
  isLoading,
  isError,
  onRetry,
  className,
}: {
  data?: CollaborationOverview
  isLoading?: boolean
  isError?: boolean
  onRetry: () => void
  className?: string
}) {
  const today = data?.today
  const todayMessages = (data?.activity24h ?? []).reduce(
    (sum, bucket) => sum + bucket.messageCount,
    0
  )
  const statValue = (value?: number) =>
    typeof value === "number" ? numberFormatter.format(value) : "—"
  const stats = [
    { label: "موضوع", value: today?.topicCount },
    { label: "کانال", value: today?.channelCount },
    { label: "خوانده‌نشده", value: today?.unreadCount },
  ]

  return (
    <SurfaceCard className={`overflow-hidden ${className ?? ""}`}>
      <div className="grid md:grid-cols-[minmax(0,0.82fr)_minmax(0,1.25fr)]">
        <div className="flex min-w-0 flex-col justify-between gap-3 p-4 md:border-e md:border-[var(--app-divider)]">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--app-heading)]">
                <span
                  className="size-2 rounded-full bg-[var(--app-primary)]"
                  aria-hidden="true"
                />
                نبض امروز
              </span>
              <span className="text-[10px] text-[var(--app-text-secondary)]">
                {formatDate(data?.generatedAt)}
              </span>
            </div>
            <p className="mt-2 text-base leading-7 font-extrabold tracking-tight text-[var(--app-heading)] sm:text-lg">
              پیام تازه:{" "}
              <span className="tabular-nums">{statValue(todayMessages)}</span>
              <span className="mx-1.5 text-[var(--app-text-secondary)]">
                ·
              </span>
              پرسش در انتظار پاسخ:{" "}
              <span className="tabular-nums">
                {statValue(today?.openQuestionCount)}
              </span>
            </p>
            {isError ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-2 h-7 gap-1 rounded-lg px-2 text-[10px]"
                onClick={onRetry}
              >
                <RefreshCw className="size-3" aria-hidden="true" />
                تلاش دوباره
              </Button>
            ) : null}
          </div>
          <dl className="grid grid-cols-3 gap-2 border-t border-[var(--app-divider)] pt-3">
            {stats.map((item) => (
              <div key={item.label} className="min-w-0">
                <dt className="text-[10px] text-[var(--app-text-secondary)]">
                  {item.label}
                </dt>
                <dd className="mt-0.5 text-lg font-extrabold text-[var(--app-heading)] tabular-nums">
                  {statValue(item.value)}
                </dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="hidden min-w-0 p-4 md:block">
          {data?.activity24h?.length ? (
            <CollaborationActivityChart
              buckets={data.activity24h}
              peakUnanswered={data.peakUnanswered}
            />
          ) : (
            <p className="text-[11px] text-[var(--app-text-secondary)]">
              {isLoading
                ? "در حال دریافت نبض امروز..."
                : "داده‌ای برای نمودار فعالیت موجود نیست."}
            </p>
          )}
        </div>
      </div>
    </SurfaceCard>
  )
}
