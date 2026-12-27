import {
  ArrowLeft,
  BarChart3,
  PieChart,
} from "lucide-react"
import {
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react"
import { Link } from "react-router-dom"

import { Button } from "@workspace/ui/components/button"
import { cn } from "@workspace/ui/lib/utils"

import { EmptyState } from "@/components/shared/EmptyState"
import { SurfaceCard } from "@/components/shared/SurfaceCard"
import { uiText } from "@/config/uiText"

import type { DashboardSummary } from "../types/dashboard.types"
import {
  buildPortfolioSegments,
  buildTrendPoints,
  niceTrendMax,
} from "../utils/dashboardModel"
import {
  formatCount,
  formatIrrBillions,
  formatIrrBillionsValue,
  formatIrrExact,
  formatPercent,
} from "../utils/dashboardFormatters"

const text = uiText.dashboard.redesign

type TrendMode = "count" | "value"

const WIDTH = 940
const HEIGHT = 292
const PLOT_LEFT = 84
const PLOT_RIGHT = 24
const PLOT_TOP = 22
const PLOT_BOTTOM = 44
const GRID_LINES = 4

function buildPath(values: number[], maxValue: number) {
  const chartWidth = WIDTH - PLOT_LEFT - PLOT_RIGHT
  const chartHeight = HEIGHT - PLOT_TOP - PLOT_BOTTOM
  const step = values.length > 1 ? chartWidth / (values.length - 1) : 0
  return values
    .map((value, index) => {
      const x = PLOT_LEFT + index * step
      const y =
        PLOT_TOP +
        chartHeight -
        (maxValue > 0 ? (value / maxValue) * chartHeight : 0)
      return `${index === 0 ? "M" : "L"} ${x.toFixed(2)} ${y.toFixed(2)}`
    })
    .join(" ")
}

function pointPosition(
  index: number,
  value: number,
  count: number,
  maxValue: number
) {
  const chartWidth = WIDTH - PLOT_LEFT - PLOT_RIGHT
  const chartHeight = HEIGHT - PLOT_TOP - PLOT_BOTTOM
  const step = count > 1 ? chartWidth / (count - 1) : 0
  return {
    x: PLOT_LEFT + index * step,
    y:
      PLOT_TOP +
      chartHeight -
      (maxValue > 0 ? (value / maxValue) * chartHeight : 0),
  }
}

function formatSeriesValue(
  value: number,
  raw: number | string | null | undefined,
  mode: TrendMode
) {
  if (mode === "count") {
    return `${formatCount(raw ?? value)} ${text.units.opportunity}`
  }
  return formatIrrBillions(raw ?? value)
}

function SeriesDot({ color }: { color: string }) {
  return (
    <span
      className="size-2.5 shrink-0 rounded-full"
      style={{ backgroundColor: color }}
      aria-hidden="true"
    />
  )
}

export function OpportunityTrendChart({
  data,
  canViewValues = true,
  canViewOpportunities = false,
}: {
  data: DashboardSummary["opportunityTrend12m"]
  canViewValues?: boolean
  canViewOpportunities?: boolean
}) {
  const trendText = text.trend
  const [mode, setMode] = useState<TrendMode>("count")
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null)
  const svgRef = useRef<SVGSVGElement>(null)

  const effectiveMode: TrendMode = canViewValues ? mode : "count"
  const points = useMemo(
    () => buildTrendPoints(data, effectiveMode),
    [data, effectiveMode]
  )
  const maxValue = useMemo(
    () =>
      niceTrendMax(
        Math.max(
          1,
          ...points.flatMap((item) => [item.created, item.won, item.lost])
        )
      ),
    [points]
  )
  const activeIndex =
    selectedIndex !== null && selectedIndex < points.length
      ? selectedIndex
      : null
  const selected = activeIndex === null ? null : points[activeIndex]

  const series = [
    {
      key: "created" as const,
      label: trendText.series.created,
      color: "var(--text-muted)",
      value: (point: (typeof points)[number]) => point.created,
      raw: (point: (typeof points)[number]) => point.createdRaw,
    },
    {
      key: "won" as const,
      label: trendText.series.won,
      color: "var(--primary)",
      value: (point: (typeof points)[number]) => point.won,
      raw: (point: (typeof points)[number]) => point.wonRaw,
    },
    {
      key: "lost" as const,
      label: trendText.series.lost,
      color: "var(--destructive)",
      value: (point: (typeof points)[number]) => point.lost,
      raw: (point: (typeof points)[number]) => point.lostRaw,
    },
  ]

  const handleChartKeyDown = (event: KeyboardEvent<SVGSVGElement>) => {
    if (!points.length) return
    const current = activeIndex ?? 0
    let next: number
    if (event.key === "ArrowRight") next = Math.min(points.length - 1, current + 1)
    else if (event.key === "ArrowLeft") next = Math.max(0, current - 1)
    else if (event.key === "Home") next = 0
    else if (event.key === "End") next = points.length - 1
    else return
    event.preventDefault()
    setSelectedIndex(next)
    svgRef.current
      ?.querySelector<SVGGElement>(`[data-month-index="${next}"]`)
      ?.focus()
  }

  const emptyAction = canViewOpportunities ? (
    <Button
      variant="outline"
      className="rounded-[10px]"
      render={<Link to="/opportunities" />}
    >
      {trendText.viewOpportunities}
    </Button>
  ) : undefined

  return (
    <SurfaceCard className="dashboard-reveal min-w-0 overflow-hidden p-4 sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h2 className="text-base font-bold text-[var(--app-heading)]">
            {trendText.title}
          </h2>
          <p className="mt-1 text-xs leading-6 text-[var(--app-text-secondary)]">
            {trendText.description}
          </p>
        </div>
        <div
          role="group"
          aria-label="حالت نمایش نمودار"
          className="flex w-fit shrink-0 rounded-xl border border-[var(--app-divider)] bg-[var(--app-background)] p-1"
        >
          {(canViewValues ? (["count", "value"] as const) : (["count"] as const)).map(
            (item) => (
              <Button
                key={item}
                type="button"
                variant="ghost"
                aria-pressed={effectiveMode === item}
                className={cn(
                  "h-8 rounded-lg px-3 text-xs",
                  effectiveMode === item
                    ? "bg-[var(--app-surface)] text-[var(--app-primary)] shadow-[var(--app-shadow-card)] hover:bg-[var(--app-surface)]"
                    : "text-[var(--app-text-secondary)]"
                )}
                onClick={() => {
                  setMode(item)
                  setSelectedIndex(null)
                }}
              >
                {trendText.modes[item]}
              </Button>
            )
          )}
        </div>
      </div>

      {!points.length ? (
        <div className="mt-4">
          <EmptyState
            icon={BarChart3}
            title={trendText.emptyTitle}
            description={trendText.emptyDescription}
            action={emptyAction}
          />
        </div>
      ) : (
        <>
          <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-xs text-[var(--app-text-secondary)]">
            {series.map((item) => (
              <span key={item.key} className="inline-flex items-center gap-1.5">
                <SeriesDot color={item.color} />
                {item.label}
              </span>
            ))}
          </div>

          <div
            role="region"
            aria-label={trendText.ariaLabel}
            tabIndex={0}
            className="relative mt-3 overflow-x-auto rounded-xl border border-[var(--app-divider)] bg-[var(--app-background)]/45 p-2 [scrollbar-width:thin]"
          >
            <div className="mb-1 px-1 text-[11px] font-medium text-[var(--app-text-secondary)]">
              {effectiveMode === "count"
                ? trendText.axisCount
                : trendText.axisValue}
            </div>

            {selected ? (
              <div
                role="status"
                className="pointer-events-none absolute end-4 top-8 z-10 min-w-48 rounded-xl border border-[var(--app-divider)] bg-[var(--app-surface)]/95 p-3 text-xs shadow-[var(--app-shadow-popover)] backdrop-blur"
              >
                <strong className="text-[var(--app-heading)]">
                  {selected.title}
                </strong>
                <div className="mt-2 grid gap-1.5 text-[var(--app-text-secondary)]">
                  {series.map((item) => (
                    <div
                      key={item.key}
                      className="flex items-center justify-between gap-5"
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <SeriesDot color={item.color} />
                        {item.label}
                      </span>
                      <strong className="text-[var(--app-heading)] tabular-nums">
                        {formatSeriesValue(
                          item.value(selected),
                          item.raw(selected),
                          effectiveMode
                        )}
                      </strong>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            <svg
              ref={svgRef}
              viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
              className="min-w-[620px] w-full"
              role="group"
              aria-label={trendText.ariaLabel}
              onKeyDown={handleChartKeyDown}
              onMouseLeave={() => setSelectedIndex(null)}
            >
              {Array.from({ length: GRID_LINES + 1 }).map((_, index) => {
                const ratio = index / GRID_LINES
                const y = PLOT_TOP + (HEIGHT - PLOT_TOP - PLOT_BOTTOM) * ratio
                const axisValue = maxValue * (1 - ratio)
                return (
                  <g key={index}>
                    <line
                      x1={PLOT_LEFT}
                      x2={WIDTH - PLOT_RIGHT}
                      y1={y}
                      y2={y}
                      stroke="var(--border)"
                      strokeWidth="1"
                    />
                    <text
                      x={PLOT_LEFT - 12}
                      y={y + 4}
                      textAnchor="end"
                      fontSize="10"
                      fill="var(--text-muted)"
                    >
                      {effectiveMode === "count"
                        ? formatCount(Math.round(axisValue))
                        : formatIrrBillionsValue(axisValue)}
                    </text>
                  </g>
                )
              })}

              {series.map((item, seriesIndex) => {
                const values = points.map((point) => item.value(point))
                const path = buildPath(values, maxValue)
                return (
                  <g key={item.key}>
                    <path
                      d={path}
                      fill="none"
                      stroke={item.color}
                      strokeWidth={seriesIndex === 0 ? 2.5 : 3}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeDasharray={
                        seriesIndex === 2 ? "7 6" : undefined
                      }
                    />
                    {points.map((point, index) => {
                      const position = pointPosition(
                        index,
                        item.value(point),
                        points.length,
                        maxValue
                      )
                      return (
                        <circle
                          key={`${item.key}-${index}`}
                          cx={position.x}
                          cy={position.y}
                          r={activeIndex === index ? 5 : 3.5}
                          fill={item.color}
                          stroke="var(--surface)"
                          strokeWidth="2"
                        />
                      )
                    })}
                  </g>
                )
              })}

              {points.map((point, index) => {
                const first = pointPosition(
                  index,
                  point.created,
                  points.length,
                  maxValue
                )
                const chartWidth = WIDTH - PLOT_LEFT - PLOT_RIGHT
                const hitWidth = Math.max(
                  42,
                  chartWidth / Math.max(points.length, 1)
                )
                const label = `${point.title}: ${series
                  .map(
                    (item) =>
                      `${item.label} ${formatSeriesValue(
                        item.value(point),
                        item.raw(point),
                        effectiveMode
                      )}`
                  )
                  .join("، ")}`
                return (
                  <g
                    key={`${point.periodStart}-${index}`}
                    data-month-index={index}
                    tabIndex={0}
                    role="img"
                    aria-label={label}
                    className="cursor-pointer outline-none focus-visible:[&>rect]:fill-[var(--primary-soft)]"
                    onMouseEnter={() => setSelectedIndex(index)}
                    onFocus={() => setSelectedIndex(index)}
                    onClick={() => setSelectedIndex(index)}
                  >
                    <rect
                      x={first.x - hitWidth / 2}
                      y={PLOT_TOP}
                      width={hitWidth}
                      height={HEIGHT - PLOT_TOP - PLOT_BOTTOM}
                      fill="transparent"
                    />
                    <text
                      x={first.x}
                      y={HEIGHT - 12}
                      textAnchor="middle"
                      fontSize="11"
                      fill={
                        activeIndex === index
                          ? "var(--text)"
                          : "var(--text-muted)"
                      }
                    >
                      {point.label}
                    </text>
                  </g>
                )
              })}
            </svg>
          </div>

          <details className="mt-3 rounded-xl border border-[var(--app-divider)] bg-[var(--app-background)]/35">
            <summary className="cursor-pointer px-3 py-2 text-xs font-semibold text-[var(--app-primary)] outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--app-focus)]">
              {trendText.textSummary}
            </summary>
            <div className="overflow-x-auto border-t border-[var(--app-divider)] p-2">
              <table className="w-full min-w-[420px] text-xs">
                <caption className="sr-only">
                  {trendText.ariaLabel}
                </caption>
                <thead>
                  <tr className="text-[var(--app-text-secondary)]">
                    <th scope="col" className="px-2 py-1.5 text-start font-medium">
                      {trendText.monthColumn}
                    </th>
                    {series.map((item) => (
                      <th
                        key={item.key}
                        scope="col"
                        className="px-2 py-1.5 text-start font-medium"
                      >
                        {item.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {points.map((point) => (
                    <tr
                      key={point.periodStart}
                      className="border-t border-[var(--app-divider)]/60"
                    >
                      <th
                        scope="row"
                        className="px-2 py-1.5 text-start font-medium text-[var(--app-heading)]"
                      >
                        {point.title}
                      </th>
                      {series.map((item) => (
                        <td
                          key={item.key}
                          className="px-2 py-1.5 text-[var(--app-text-secondary)] tabular-nums"
                        >
                          {formatSeriesValue(
                            item.value(point),
                            item.raw(point),
                            effectiveMode
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </>
      )}
    </SurfaceCard>
  )
}

export function OpportunityStatusDonut({
  portfolio,
  canViewValues = true,
  canViewOpportunities = false,
}: {
  portfolio: DashboardSummary["portfolio"]
  canViewValues?: boolean
  canViewOpportunities?: boolean
}) {
  const statusText = text.portfolio
  const [activeKey, setActiveKey] = useState<string | null>(null)
  const { totalCount, segments } = useMemo(
    () => buildPortfolioSegments(portfolio),
    [portfolio]
  )
  const visibleSegments = segments.filter((segment) => segment.count > 0)
  const active = segments.find((segment) => segment.key === activeKey)
  const renderedSegments = visibleSegments.map((segment, index) => ({
    ...segment,
    start: visibleSegments
      .slice(0, index)
      .reduce((sum, item) => sum + item.percentage, 0),
  }))

  const header = (
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div className="min-w-0">
        <h2 className="text-base font-bold text-[var(--app-heading)]">
          {statusText.title}
        </h2>
        <p className="mt-1 text-xs leading-6 text-[var(--app-text-secondary)]">
          {statusText.description}
        </p>
      </div>
      {canViewOpportunities ? (
        <Link
          to="/opportunities"
          className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-[var(--app-primary)] hover:bg-[var(--app-primary-soft)]"
        >
          {statusText.viewOpportunities}
          <ArrowLeft className="size-3.5" aria-hidden="true" />
        </Link>
      ) : null}
    </div>
  )

  if (totalCount <= 0) {
    return (
      <SurfaceCard className="dashboard-reveal min-w-0 overflow-hidden p-4 sm:p-5">
        {header}
        <div className="mt-4">
          <EmptyState
            icon={PieChart}
            title={statusText.emptyTitle}
            description={statusText.emptyDescription}
          />
        </div>
      </SurfaceCard>
    )
  }

  const donutLabel = `${statusText.ariaLabel}: ${statusText.total} ${formatCount(totalCount)}، ${segments
    .map(
      (segment) =>
        `${segment.label} ${formatCount(segment.count)} (${formatPercent(segment.percentage)})`
    )
    .join("، ")}`

  return (
    <SurfaceCard className="dashboard-reveal min-w-0 overflow-hidden p-4 sm:p-5">
      {header}

      <div className="relative mt-4 grid place-items-center">
        {active ? (
          <div
            role="status"
            className="pointer-events-none absolute top-0 z-10 rounded-xl border border-[var(--app-divider)] bg-[var(--app-surface)]/95 px-3 py-2 text-center text-xs shadow-[var(--app-shadow-popover)] backdrop-blur"
          >
            <strong className="block text-[var(--app-heading)]">
              {active.label}
            </strong>
            <span className="mt-0.5 block text-[var(--app-text-secondary)]">
              {statusText.countLabel}: {formatCount(active.count)} ·{" "}
              {statusText.shareLabel}: {formatPercent(active.percentage)}
            </span>
            {canViewValues ? (
              <span className="mt-0.5 block text-[var(--app-text-secondary)]">
                {active.hasValue
                  ? `${statusText.valueLabel}: ${formatIrrBillions(active.valueIrr)}`
                  : statusText.noValue}
              </span>
            ) : null}
          </div>
        ) : null}

        <div
          className="relative size-48 sm:size-52"
          aria-label={donutLabel}
        >
          <svg
            viewBox="0 0 120 120"
            className="size-full -rotate-90"
            role="group"
            aria-label={donutLabel}
            onMouseLeave={() => setActiveKey(null)}
          >
            <circle
              cx="60"
              cy="60"
              r="42"
              fill="none"
              stroke="var(--surface-muted)"
              strokeWidth="18"
              pathLength="100"
            />
            {renderedSegments.map((segment) => (
              <circle
                key={segment.key}
                cx="60"
                cy="60"
                r="42"
                fill="none"
                stroke={segment.colorVar}
                strokeWidth={activeKey === segment.key ? 20 : 18}
                pathLength="100"
                strokeDasharray={`${Math.max(segment.percentage, 0.001)} ${Math.max(100 - segment.percentage, 0)}`}
                strokeDashoffset={-segment.start}
                strokeLinecap="butt"
                tabIndex={0}
                role="img"
                aria-label={`${segment.label}: ${formatCount(segment.count)} ${text.units.opportunity}، ${formatPercent(segment.percentage)}`}
                className="cursor-pointer transition-[stroke-width] outline-none focus-visible:stroke-[var(--primary)] motion-reduce:transition-none"
                onMouseEnter={() => setActiveKey(segment.key)}
                onFocus={() => setActiveKey(segment.key)}
                onBlur={() => setActiveKey(null)}
              />
            ))}
          </svg>
          <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
            <div>
              <strong className="block text-3xl font-extrabold text-[var(--app-heading)] tabular-nums">
                {formatCount(totalCount)}
              </strong>
              <span className="mt-1 block text-xs font-medium text-[var(--app-text-secondary)]">
                {statusText.total}
              </span>
              {canViewValues ? (
                <span
                  className="mt-1 block max-w-36 truncate text-[11px] text-[var(--app-text-secondary)]"
                  title={formatIrrExact(portfolio.total.estimatedValueIrr)}
                >
                  {formatIrrBillions(portfolio.total.estimatedValueIrr)}
                </span>
              ) : null}
            </div>
          </div>
        </div>
      </div>

      <div className="mt-4 grid gap-2">
        {segments.map((segment) => (
          <div
            key={segment.key}
            className={cn(
              "grid min-w-0 grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-3 gap-y-1 rounded-xl border px-3 py-2 text-xs transition-colors",
              activeKey === segment.key
                ? "border-[var(--app-primary)]/35 bg-[var(--app-primary-soft)]/35"
                : "border-[var(--app-divider)] bg-[var(--app-background)]/45"
            )}
            onMouseEnter={() => setActiveKey(segment.key)}
            onMouseLeave={() => setActiveKey(null)}
          >
            <span className="flex min-w-0 items-center gap-2">
              <span
                className="size-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: segment.colorVar }}
                aria-hidden="true"
              />
              <strong className="truncate font-semibold text-[var(--app-heading)]">
                {segment.label}
              </strong>
            </span>
            <span className="whitespace-nowrap text-end text-[var(--app-text-secondary)] tabular-nums">
              {statusText.countLabel}:{" "}
              <strong className="font-semibold text-[var(--app-heading)]">
                {formatCount(segment.count)}
              </strong>
            </span>
            <span className="whitespace-nowrap text-end text-[var(--app-text-secondary)] tabular-nums">
              {statusText.shareLabel}:{" "}
              <strong className="font-semibold text-[var(--app-heading)]">
                {formatPercent(segment.percentage)}
              </strong>
            </span>
            {canViewValues ? (
              <span className="col-span-3 truncate text-[11px] text-[var(--app-text-secondary)]">
                {segment.hasValue
                  ? `${statusText.valueLabel}: ${formatIrrBillions(segment.valueIrr)}`
                  : `${statusText.valueLabel}: ${statusText.noValue}`}
              </span>
            ) : null}
          </div>
        ))}
      </div>
    </SurfaceCard>
  )
}
