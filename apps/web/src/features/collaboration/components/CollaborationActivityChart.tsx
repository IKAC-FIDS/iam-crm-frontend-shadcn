import { useId } from "react"

import { cn } from "@workspace/ui/lib/utils"

import type { CollaborationActivityHour } from "../types/collaboration.types"
import { formatHourLabel } from "../utils/collaborationModel"

const numberFormatter = new Intl.NumberFormat("fa-IR", {
  maximumFractionDigits: 0,
})

function buildPoints(
  buckets: CollaborationActivityHour[],
  width: number,
  height: number,
  top: number,
  bottom: number,
  maxValue: number
) {
  const plotWidth = width - 24
  const plotHeight = height - top - bottom
  return buckets.map((bucket, index) => {
    const x =
      buckets.length <= 1
        ? 12 + plotWidth / 2
        : 12 + (index / (buckets.length - 1)) * plotWidth
    const value = Math.max(0, bucket.messageCount)
    const y = top + plotHeight - (value / maxValue) * plotHeight
    return { x, y, bucket }
  })
}

function buildLinePath(points: Array<{ x: number; y: number }>) {
  if (!points.length) return ""
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`
  let path = `M ${points[0].x} ${points[0].y}`
  for (let index = 1; index < points.length; index += 1) {
    const previous = points[index - 1]
    const current = points[index]
    const midX = (previous.x + current.x) / 2
    path += ` C ${midX} ${previous.y}, ${midX} ${current.y}, ${current.x} ${current.y}`
  }
  return path
}

export function CollaborationActivityChart({
  buckets,
  peakUnanswered,
  className,
}: {
  buckets: CollaborationActivityHour[]
  peakUnanswered: { hourStart: string; count: number } | null
  className?: string
}) {
  const gradientId = `collab-activity-${useId().replace(/:/g, "")}`
  const width = 620
  const height = 150
  const top = 18
  const bottom = 24
  const maxMessages = Math.max(
    1,
    ...buckets.map((bucket) => bucket.messageCount)
  )
  const points = buildPoints(
    buckets,
    width,
    height,
    top,
    bottom,
    maxMessages
  )
  const linePath = buildLinePath(points)
  const firstPoint = points[0]
  const lastPoint = points[points.length - 1]
  const baseline = height - bottom
  const areaPath =
    firstPoint && lastPoint
      ? `${linePath} L ${lastPoint.x} ${baseline} L ${firstPoint.x} ${baseline} Z`
      : ""
  const peakIndex = peakUnanswered
    ? buckets.findIndex(
        (bucket) => bucket.hourStart === peakUnanswered.hourStart
      )
    : -1
  const peakPoint = peakIndex >= 0 ? points[peakIndex] : null
  const xLabels = [0, 6, 12, 18, 23]
    .filter((index) => index < buckets.length)
    .map((index) => ({
      index,
      point: points[index],
      label: formatHourLabel(buckets[index].hourStart),
    }))
  const totalMessages = buckets.reduce(
    (sum, bucket) => sum + bucket.messageCount,
    0
  )
  const totalUnanswered = buckets.reduce(
    (sum, bucket) => sum + bucket.unansweredCount,
    0
  )

  return (
    <div className={cn("min-w-0", className)}>
      <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-[var(--app-text-secondary)]">
        <span className="font-bold text-[var(--app-heading)]">
          فعالیت ۲۴ ساعته
        </span>
        <span className="text-[var(--app-primary)]">
          {peakUnanswered
            ? `اوج پرسش‌های بی‌پاسخ: ساعت ${formatHourLabel(peakUnanswered.hourStart)} (${numberFormatter.format(peakUnanswered.count)})`
            : "پرسش بی‌پاسخی در ۲۴ ساعت گذشته ثبت نشده است."}
        </span>
      </div>
      <div
        role="img"
        aria-label="نمودار فعالیت پیام‌ها در ۲۴ ساعت گذشته"
        className="mt-1 w-full"
      >
        <svg
          viewBox={`0 0 ${width} ${height}`}
          preserveAspectRatio="none"
          className="h-28 w-full overflow-visible sm:h-32"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop
                offset="0%"
                stopColor="var(--app-primary)"
                stopOpacity="0.24"
              />
              <stop
                offset="100%"
                stopColor="var(--app-primary)"
                stopOpacity="0.01"
              />
            </linearGradient>
          </defs>
          {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
            const y = top + (height - top - bottom) * ratio
            return (
              <line
                key={ratio}
                x1="12"
                x2={width - 12}
                y1={y}
                y2={y}
                stroke="var(--app-divider)"
                strokeWidth="1"
                strokeDasharray="3 5"
                opacity="0.75"
              />
            )
          })}
          {peakPoint ? (
            <>
              <line
                x1={peakPoint.x}
                x2={peakPoint.x}
                y1={8}
                y2={baseline}
                stroke="var(--app-warning)"
                strokeWidth="1"
                strokeDasharray="4 4"
                opacity="0.75"
              />
              <circle
                cx={peakPoint.x}
                cy={peakPoint.y}
                r="4"
                fill="var(--app-surface)"
                stroke="var(--app-warning)"
                strokeWidth="2"
              />
            </>
          ) : null}
          {areaPath ? (
            <path d={areaPath} fill={`url(#${gradientId})`} />
          ) : null}
          {linePath ? (
            <path
              d={linePath}
              fill="none"
              stroke="var(--app-primary)"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ) : null}
          {xLabels.map(({ index, point, label }) => (
            <text
              key={index}
              x={point?.x ?? 12}
              y={height - 4}
              textAnchor="middle"
              fontSize="9"
              fill="var(--app-text-secondary)"
            >
              {label}
            </text>
          ))}
        </svg>
      </div>
      <p className="mt-1 text-[10px] text-[var(--app-text-secondary)]">
        {numberFormatter.format(totalMessages)} پیام در ۲۴ ساعت گذشته
        {totalUnanswered > 0
          ? ` · ${numberFormatter.format(totalUnanswered)} پرسش بی‌پاسخ`
          : ""}
      </p>
    </div>
  )
}
