import type { LucideIcon } from "lucide-react"
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  BriefcaseBusiness,
  CalendarDays,
  CalendarRange,
  CheckSquare2,
  Minus,
  Target,
} from "lucide-react"
import type { PointerEvent as ReactPointerEvent } from "react"
import { Link } from "react-router-dom"

import { cn } from "@workspace/ui/lib/utils"

import { SurfaceCard } from "@/components/shared/SurfaceCard"
import { uiText } from "@/config/uiText"

import type { DashboardSummary } from "../types/dashboard.types"
import {
  buildMetricDelta,
} from "../utils/dashboardModel"
import {
  formatCount,
  formatDateRange,
  formatIrrBillions,
  formatIrrExact,
  formatPercent,
} from "../utils/dashboardFormatters"

const text = uiText.dashboard.redesign
const emptyText = text.emptyValue

const toneClass = {
  positive: "bg-[var(--app-primary-soft)] text-[var(--app-primary)]",
  negative:
    "bg-[var(--destructive-soft)] text-[var(--destructive-foreground)]",
  neutral: "bg-muted text-muted-foreground",
} as const

function setSpotlightVariables(event: ReactPointerEvent<HTMLDivElement>) {
  const element = event.currentTarget
  const rect = element.getBoundingClientRect()
  element.style.setProperty("--spot-x", `${event.clientX - rect.left}px`)
  element.style.setProperty("--spot-y", `${event.clientY - rect.top}px`)
}

function DeltaBadge({
  metric,
  comparisonRange,
}: {
  metric: ReturnType<typeof buildMetricDelta>
  comparisonRange?: string
}) {
  if (!metric) return null
  if (metric.label === emptyText) {
    return (
      <span className="text-[11px] text-[var(--app-text-secondary)]">
        {metric.description}
      </span>
    )
  }
  const Icon =
    metric.direction === "up"
      ? ArrowUp
      : metric.direction === "down"
        ? ArrowDown
        : Minus
  return (
    <span
      title={
        comparisonRange
          ? `${metric.description} (${comparisonRange})`
          : metric.description
      }
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-semibold tabular-nums",
        toneClass[metric.tone]
      )}
    >
      <Icon className="size-3.5" aria-hidden="true" />
      <span>{metric.label}</span>
      <span className="font-medium opacity-75">{metric.description}</span>
    </span>
  )
}

export function DashboardTodayStrip({
  summary,
  canViewTasks,
  canViewMeetings,
}: {
  summary: DashboardSummary
  canViewTasks: boolean
  canViewMeetings: boolean
}) {
  const strip = text.today
  const tiles: Array<{
    id: string
    label: string
    value: number
    unit: string
    icon: LucideIcon
    to?: string
    warning?: boolean
  }> = [
    {
      id: "tasks-due-today",
      label: strip.dueToday,
      value: summary.current.tasks.dueTodayCount,
      unit: text.units.task,
      icon: CheckSquare2,
      to: canViewTasks ? "/tasks?dueState=today" : undefined,
    },
    {
      id: "tasks-overdue",
      label: strip.overdueTasks,
      value: summary.current.tasks.overdueCount,
      unit: text.units.task,
      icon: AlertTriangle,
      to: canViewTasks ? "/tasks?dueState=overdue" : undefined,
      warning: summary.current.tasks.overdueCount > 0,
    },
    {
      id: "meetings-today",
      label: strip.meetingsToday,
      value: summary.current.meetings.todayCount,
      unit: text.units.meeting,
      icon: CalendarDays,
      to: canViewMeetings ? "/meetings?quick=today" : undefined,
    },
    {
      id: "meetings-upcoming",
      label: strip.meetingsUpcoming,
      value: summary.current.meetings.upcomingSevenDaysCount,
      unit: text.units.meeting,
      icon: CalendarRange,
      to: canViewMeetings ? "/meetings?quick=upcoming" : undefined,
    },
  ]

  return (
    <section
      aria-labelledby="dashboard-today-title"
      className="grid min-w-0 gap-1.5"
    >
      <h2
        id="dashboard-today-title"
        className="px-0.5 text-xs font-bold text-[var(--app-text-secondary)]"
      >
        {strip.title}
      </h2>
      <div className="grid min-w-0 grid-cols-2 gap-3 lg:grid-cols-4">
        {tiles.map((tile) => {
          const Icon = tile.icon
          const content = (
            <>
              <span className="min-w-0">
                <span className="block truncate text-xs font-medium text-[var(--app-text-secondary)]">
                  {tile.label}
                </span>
                <span className="mt-1 flex items-baseline gap-1.5">
                  <strong className="text-xl leading-7 font-extrabold text-[var(--app-heading)] tabular-nums sm:text-2xl">
                    {formatCount(tile.value)}
                  </strong>
                  <span className="text-[11px] text-[var(--app-text-secondary)]">
                    {tile.unit}
                  </span>
                </span>
              </span>
              <span
                className={cn(
                  "grid size-9 shrink-0 place-items-center rounded-[10px]",
                  tile.warning
                    ? "bg-[var(--warning-light)] text-[var(--warning-foreground)]"
                    : "bg-[var(--app-primary-soft)] text-[var(--app-primary)]"
                )}
              >
                <Icon className="size-4" aria-hidden="true" />
              </span>
            </>
          )
          const className = cn(
            "flex min-w-0 items-center justify-between gap-3 rounded-[var(--app-radius-card)] border px-3 py-2.5 shadow-[var(--app-shadow-card)] transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--app-focus)] sm:px-4",
            tile.warning
              ? "border-[var(--warning)]/35 bg-[var(--warning-light)]/60"
              : "border-[var(--app-divider)] bg-[var(--app-surface)]",
            tile.to &&
              "cursor-pointer hover:border-[var(--app-primary)]/35 hover:shadow-[var(--app-shadow-card-hover)]"
          )
          return tile.to ? (
            <Link key={tile.id} to={tile.to} className={className}>
              {content}
            </Link>
          ) : (
            <div key={tile.id} className={className}>
              {content}
            </div>
          )
        })}
      </div>
    </section>
  )
}

export function DashboardKpiGrid({
  summary,
  periodLabel,
  comparisonRange,
  canViewFinancials,
  canViewOpportunities,
}: {
  summary: DashboardSummary
  periodLabel: string
  comparisonRange?: string
  canViewFinancials: boolean
  canViewOpportunities: boolean
}) {
  const active = summary.current.activeOpportunities
  const period = summary.periodPerformance.opportunities
  const forecast = summary.forecast
  const forecastRange = formatDateRange({
    startDate: forecast.horizonStartDate,
    endDate: forecast.horizonEndDate,
  })

  const metrics = summary.periodComparison?.metrics ?? []
  const valueMetric = metrics.find(
    (metric) => metric.key === "OPPORTUNITIES_WON_VALUE_IRR"
  )
  const countMetric = metrics.find(
    (metric) => metric.key === "OPPORTUNITIES_WON"
  )
  const delta = buildMetricDelta(
    canViewFinancials ? (valueMetric ?? countMetric) : (countMetric ?? valueMetric)
  )

  return (
    <section
      aria-label="شاخص‌های اصلی داشبورد"
      className="grid min-w-0 gap-4 md:grid-cols-3"
    >
      <SurfaceCard
        onPointerMove={setSpotlightVariables}
        className="dashboard-spotlight dashboard-reveal p-5"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-[var(--app-heading)]">
              {text.kpis.activePipeline.title}
            </h2>
            <p className="mt-0.5 text-[11px] font-medium text-[var(--app-text-secondary)]">
              {text.kpis.activePipeline.opportunityCount}:{" "}
              {formatCount(active.count)} {text.units.opportunity}
            </p>
          </div>
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[var(--app-primary-soft)] text-[var(--app-primary)]">
            <BriefcaseBusiness className="size-5" aria-hidden="true" />
          </span>
        </div>
        <div
          className="mt-3 text-[1.65rem] leading-tight font-extrabold tracking-tight text-[var(--app-heading)] tabular-nums sm:text-3xl"
          title={
            canViewFinancials ? formatIrrExact(active.estimatedValueIrr) : undefined
          }
        >
          {canViewFinancials
            ? formatIrrBillions(active.estimatedValueIrr)
            : `${formatCount(active.count)} ${text.units.opportunity}`}
        </div>
        {canViewFinancials ? (
          <p
            className="mt-2 text-xs leading-6 text-[var(--app-text-secondary)]"
            title={text.kpis.activePipeline.weightedHint}
          >
            {text.kpis.activePipeline.weighted}:{" "}
            <strong className="font-semibold text-[var(--app-heading)] tabular-nums">
              {formatIrrBillions(active.weightedValueIrr)}
            </strong>{" "}
            <span className="cursor-help underline decoration-dotted underline-offset-2">
              ({text.kpis.activePipeline.weightedHint})
            </span>
          </p>
        ) : (
          <p className="mt-2 text-xs leading-6 text-[var(--app-text-secondary)]">
            {text.kpis.activePipeline.financialRestricted}
          </p>
        )}
      </SurfaceCard>

      <SurfaceCard
        onPointerMove={setSpotlightVariables}
        className="dashboard-spotlight dashboard-reveal p-5"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="flex flex-wrap items-center gap-2 text-sm font-bold text-[var(--app-heading)]">
              <span>{text.kpis.periodWon.title}</span>
              <span className="rounded-full border border-[var(--app-divider)] bg-[var(--app-background)] px-2 py-0.5 text-[10px] font-semibold text-[var(--app-text-secondary)]">
                {periodLabel}
              </span>
            </h2>
            <p className="mt-0.5 text-[11px] font-medium text-[var(--app-text-secondary)]">
              {text.kpis.periodWon.wonCount}: {formatCount(period.wonCount)}{" "}
              {text.units.opportunity} · {text.kpis.periodWon.winRate}:{" "}
              {formatPercent(period.winRate)}
            </p>
          </div>
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[var(--app-primary-soft)] text-[var(--app-primary)]">
            <Target className="size-5" aria-hidden="true" />
          </span>
        </div>
        <div
          className="mt-3 text-[1.65rem] leading-tight font-extrabold tracking-tight text-[var(--app-heading)] tabular-nums sm:text-3xl"
          title={
            canViewFinancials
              ? formatIrrExact(period.wonEstimatedValueIrr)
              : undefined
          }
        >
          {canViewFinancials
            ? formatIrrBillions(period.wonEstimatedValueIrr)
            : `${formatCount(period.wonCount)} ${text.units.opportunity}`}
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <DeltaBadge metric={delta} comparisonRange={comparisonRange} />
        </div>
      </SurfaceCard>

      <SurfaceCard
        onPointerMove={setSpotlightVariables}
        className="dashboard-spotlight dashboard-reveal p-5"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-[var(--app-heading)]">
              {text.kpis.forecast.title}
            </h2>
            <p className="mt-0.5 text-[11px] font-medium text-[var(--app-text-secondary)]">
              {text.kpis.forecast.horizon}: {forecastRange}
            </p>
          </div>
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[var(--app-primary-soft)] text-[var(--app-primary)]">
            <CalendarRange className="size-5" aria-hidden="true" />
          </span>
        </div>
        <div
          className="mt-3 text-[1.65rem] leading-tight font-extrabold tracking-tight text-[var(--app-heading)] tabular-nums sm:text-3xl"
          title={
            canViewFinancials
              ? formatIrrExact(forecast.weightedValueIrr)
              : undefined
          }
        >
          {canViewFinancials
            ? formatIrrBillions(forecast.weightedValueIrr)
            : `${formatCount(forecast.opportunityCount)} ${text.units.opportunity}`}
        </div>
        {canViewFinancials ? (
          <p className="mt-1 text-xs leading-6 text-[var(--app-text-secondary)]">
            {text.kpis.forecast.rawEstimate}:{" "}
            <strong className="font-semibold text-[var(--app-heading)] tabular-nums">
              {formatIrrBillions(forecast.estimatedValueIrr)}
            </strong>{" "}
            · {formatCount(forecast.opportunityCount)}{" "}
            {text.kpis.forecast.opportunityCount}
          </p>
        ) : (
          <p className="mt-1 text-xs leading-6 text-[var(--app-text-secondary)]">
            {text.kpis.forecast.financialRestricted}
          </p>
        )}
        <div className="mt-2 flex flex-wrap gap-1.5 text-[11px]">
          {forecast.overdueCloseCount > 0 ? (
            <span className="rounded-full bg-[var(--warning-light)] px-2 py-1 font-medium text-[var(--warning-foreground)]">
              {formatCount(forecast.overdueCloseCount)}{" "}
              {text.kpis.forecast.overdueClose}
            </span>
          ) : null}
          {forecast.withoutCloseDateCount > 0 ? (
            <span className="rounded-full bg-[var(--app-background)] px-2 py-1 font-medium text-[var(--app-text-secondary)]">
              {formatCount(forecast.withoutCloseDateCount)}{" "}
              {text.kpis.forecast.withoutCloseDate}
            </span>
          ) : null}
        </div>
        {canViewOpportunities ? (
          <Link
            to="/opportunities"
            className="mt-2 inline-block text-[11px] font-semibold text-[var(--app-primary)] hover:underline"
          >
            {text.header.opportunities}
          </Link>
        ) : null}
      </SurfaceCard>
    </section>
  )
}
