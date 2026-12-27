import { uiText } from "@/config/uiText"
import {
  format24Hour,
  formatJalaliDate,
  localDayKey,
  toApiDate,
} from "@/lib/date/jalali"

import type {
  DashboardComparisonMetric,
  DashboardLatestActivity,
  DashboardOverdueOpportunity,
  DashboardOverdueTask,
  DashboardOwnershipScope,
  DashboardPastScheduledMeeting,
  DashboardSalesChannels,
  DashboardSummary,
  DashboardTrendPoint,
  NumericValue,
} from "../types/dashboard.types"
import {
  formatCount,
  formatDateRange,
  formatIrrBillions,
  formatPersianMonth,
  formatPersianMonthYear,
  formatUpdatedAt,
  parseFiniteNumber,
  parseNonNegativeCount,
  toFiniteNumber,
} from "./dashboardFormatters"

const redesign = uiText.dashboard.redesign
const EMPTY = redesign.emptyValue

export const DASHBOARD_QUICK_RANGES = [7, 30, 90] as const
export type DashboardQuickRange = (typeof DASHBOARD_QUICK_RANGES)[number]
export type DashboardRangeKey = `${DashboardQuickRange}` | "custom"

export function isQuickRange(value: string | null | undefined): value is `${DashboardQuickRange}` {
  return value === "7" || value === "30" || value === "90"
}

export function resolveQuickRange(
  days: DashboardQuickRange,
  now: Date = new Date()
) {
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const start = new Date(end)
  start.setDate(start.getDate() - (days - 1))
  return {
    startDate: toApiDate(start) ?? "",
    endDate: toApiDate(end) ?? "",
  }
}

export interface DashboardFilterState {
  rangeKey: DashboardRangeKey
  startDate: string
  endDate: string
  ownershipScope: DashboardOwnershipScope
}

const ownershipScopes: DashboardOwnershipScope[] = [
  "all",
  "mine",
  "team",
  "unassigned",
]

export function parseDashboardFilterState(
  search: string | URLSearchParams,
  now: Date = new Date()
): DashboardFilterState {
  const params =
    typeof search === "string" ? new URLSearchParams(search) : search
  const scopeValue = params.get("ownershipScope")
  const ownershipScope = ownershipScopes.includes(
    scopeValue as DashboardOwnershipScope
  )
    ? (scopeValue as DashboardOwnershipScope)
    : "mine"
  const startDate = params.get("startDate")?.trim() ?? ""
  const endDate = params.get("endDate")?.trim() ?? ""
  const datePattern = /^\d{4}-\d{2}-\d{2}$/
  if (
    datePattern.test(startDate) &&
    datePattern.test(endDate) &&
    startDate <= endDate
  ) {
    return { rangeKey: "custom", startDate, endDate, ownershipScope }
  }
  const rangeParam = params.get("range")
  const days: DashboardQuickRange = isQuickRange(rangeParam)
    ? (Number(rangeParam) as DashboardQuickRange)
    : 30
  return {
    rangeKey: `${days}`,
    ...resolveQuickRange(days, now),
    ownershipScope,
  }
}

export function getQuickRangeLabel(days: DashboardQuickRange) {
  if (days === 7) return redesign.header.ranges.d7
  if (days === 90) return redesign.header.ranges.d90
  return redesign.header.ranges.d30
}

export function getGlobalPeriodLabel(
  rangeKey: DashboardRangeKey,
  dates: { startDate?: string; endDate?: string },
  summary?: DashboardSummary
) {
  if (rangeKey !== "custom") {
    return getQuickRangeLabel(Number(rangeKey) as DashboardQuickRange)
  }
  const currentPeriod = summary?.periodComparison?.currentPeriod
  if (currentPeriod) return formatDateRange(currentPeriod)
  return formatDateRange(dates)
}

export function getComparisonPeriodLabel(summary?: DashboardSummary) {
  const comparison = summary?.periodComparison?.comparisonPeriod
  return comparison ? formatDateRange(comparison) : EMPTY
}

export function formatGeneratedAt(
  value: string | null | undefined,
  now: Date = new Date()
) {
  return formatUpdatedAt(value, now)
}

export function buildDashboardInsight(
  summary: DashboardSummary,
  options: { canViewFinancials: boolean; now?: Date } = {
    canViewFinancials: false,
  }
) {
  const insight = redesign.insight
  const clauses: string[] = []

  const dueToday = parseNonNegativeCount(summary.current.tasks.dueTodayCount)
  const overdueTasks = parseNonNegativeCount(summary.current.tasks.overdueCount)
  const overdueForecast = parseNonNegativeCount(
    summary.forecast.overdueCloseCount
  )

  if (dueToday > 0) {
    clauses.push(`${formatCount(dueToday)} ${insight.dueToday}`)
  }
  if (overdueTasks > 0) {
    clauses.push(`${formatCount(overdueTasks)} ${insight.overdueTask}`)
  }
  if (overdueForecast > 0) {
    clauses.push(`${formatCount(overdueForecast)} ${insight.overdueForecast}`)
  }
  if (!clauses.length) clauses.push(insight.noUrgentTasks)

  const activeCount = parseNonNegativeCount(
    summary.current.activeOpportunities.count
  )
  if (activeCount <= 0) {
    clauses.push(insight.noActivePipeline)
  } else if (
    options.canViewFinancials &&
    parseFiniteNumber(summary.current.activeOpportunities.estimatedValueIrr) !==
      null
  ) {
    clauses.push(
      `${formatIrrBillions(summary.current.activeOpportunities.estimatedValueIrr)} ${insight.activePipeline}`
    )
  } else {
    clauses.push(
      `${formatCount(activeCount)} ${insight.restrictedPipeline}`
    )
  }

  if (clauses.length === 1) return clauses[0]
  return `${clauses.slice(0, -1).join("، ")} و ${clauses.at(-1)}`
}

export function buildMetricDelta(
  metric: DashboardComparisonMetric | null | undefined
): {
  tone: "positive" | "negative" | "neutral"
  direction: "up" | "down" | "flat"
  label: string
  description: string
  comparisonValue: NumericValue
} | null {
  if (!metric) return null
  const percent = parseFiniteNumber(metric.percentChange)
  if (percent === null) {
    return {
      tone: "neutral",
      direction: "flat",
      label: EMPTY,
      description: redesign.kpis.periodWon.comparisonUnavailable,
      comparisonValue: metric.comparisonValue,
    }
  }
  const unchanged = percent === 0 || metric.direction === "UNCHANGED"
  if (unchanged) {
    return {
      tone: "neutral",
      direction: "flat",
      label: redesign.kpis.periodWon.unchanged,
      description: redesign.kpis.periodWon.comparison,
      comparisonValue: metric.comparisonValue,
    }
  }
  const neutral = metric.polarity === "NEUTRAL" || metric.isImprovement == null
  const tone = neutral
    ? "neutral"
    : metric.isImprovement
      ? "positive"
      : "negative"
  const direction =
    metric.direction === "UP" || percent > 0
      ? "up"
      : metric.direction === "DOWN" || percent < 0
        ? "down"
        : "flat"
  const sign = percent > 0 ? "+" : percent < 0 ? "−" : ""
  const formatted = new Intl.NumberFormat("fa-IR", {
    maximumFractionDigits: 1,
  }).format(Math.abs(percent))
  return {
    tone,
    direction,
    label: `${sign}${formatted}٪`,
    description: redesign.kpis.periodWon.comparison,
    comparisonValue: metric.comparisonValue,
  }
}

export type PortfolioSegmentKey = "active" | "won" | "lost" | "other"

export interface PortfolioSegment {
  key: PortfolioSegmentKey
  label: string
  count: number
  percentage: number
  valueIrr: NumericValue
  hasValue: boolean
  colorVar: string
  isDerived: boolean
}

export function buildPortfolioSegments(portfolio: DashboardSummary["portfolio"]) {
  const totalCount = parseNonNegativeCount(portfolio.total.count)
  let remaining = totalCount
  const active = Math.min(
    parseNonNegativeCount(portfolio.active.count),
    remaining
  )
  remaining -= active
  const won = Math.min(parseNonNegativeCount(portfolio.won.count), remaining)
  remaining -= won
  const lost = Math.min(parseNonNegativeCount(portfolio.lost.count), remaining)
  remaining -= lost
  const residual = remaining

  const explicitOnHold = portfolio.onHold
  const explicitOnHoldCount = explicitOnHold
    ? parseNonNegativeCount(explicitOnHold.count)
    : null
  const onHoldValue =
    explicitOnHold &&
    explicitOnHoldCount === residual &&
    parseFiniteNumber(explicitOnHold.estimatedValueIrr) !== null
      ? explicitOnHold.estimatedValueIrr
      : null
  const otherValue = residual > 0 ? onHoldValue : null

  const share = (count: number) =>
    totalCount > 0 ? (count / totalCount) * 100 : 0

  const segments: PortfolioSegment[] = [
    {
      key: "active",
      label: redesign.portfolio.active,
      count: active,
      percentage: share(active),
      valueIrr: portfolio.active.estimatedValueIrr,
      hasValue: parseFiniteNumber(portfolio.active.estimatedValueIrr) !== null,
      colorVar: "var(--primary)",
      isDerived: false,
    },
    {
      key: "won",
      label: redesign.portfolio.won,
      count: won,
      percentage: share(won),
      valueIrr: portfolio.won.estimatedValueIrr,
      hasValue: parseFiniteNumber(portfolio.won.estimatedValueIrr) !== null,
      colorVar: "var(--accent)",
      isDerived: false,
    },
    {
      key: "lost",
      label: redesign.portfolio.lost,
      count: lost,
      percentage: share(lost),
      valueIrr: portfolio.lost.estimatedValueIrr,
      hasValue: parseFiniteNumber(portfolio.lost.estimatedValueIrr) !== null,
      colorVar: "var(--destructive)",
      isDerived: false,
    },
    {
      key: "other",
      label: redesign.portfolio.other,
      count: residual,
      percentage: share(residual),
      valueIrr: otherValue,
      hasValue: otherValue !== null,
      colorVar: "var(--warning)",
      isDerived: true,
    },
  ]

  return {
    totalCount,
    totalValueIrr: portfolio.total.estimatedValueIrr,
    segments,
  }
}

export interface TrendSeriesPoint {
  index: number
  periodStart: string
  periodEnd: string
  label: string
  title: string
  created: number
  won: number
  lost: number
  createdRaw: NumericValue
  wonRaw: NumericValue
  lostRaw: NumericValue
}

export function buildTrendPoints(
  data: readonly DashboardTrendPoint[],
  mode: "count" | "value"
): TrendSeriesPoint[] {
  return data.map((item, index) => ({
    index,
    periodStart: item.periodStart,
    periodEnd: item.periodEnd,
    label: formatPersianMonth(item.periodStart),
    title: formatPersianMonthYear(item.periodStart),
    created:
      mode === "count"
        ? parseNonNegativeCount(item.createdCount)
        : toFiniteNumber(item.createdValueIrr),
    won:
      mode === "count"
        ? parseNonNegativeCount(item.wonCount)
        : toFiniteNumber(item.wonValueIrr),
    lost:
      mode === "count"
        ? parseNonNegativeCount(item.lostCount)
        : toFiniteNumber(item.lostValueIrr),
    createdRaw:
      mode === "count" ? item.createdCount : item.createdValueIrr,
    wonRaw: mode === "count" ? item.wonCount : item.wonValueIrr,
    lostRaw: mode === "count" ? item.lostCount : item.lostValueIrr,
  }))
}

export interface IndustrySalesShareSegment {
  key: string
  label: string
  count: number
  valueIrr: number
  percentage: number
  colorVar: string
}

export interface IndustrySalesShare {
  totalValueIrr: number
  totalCount: number
  industries: IndustrySalesShareSegment[]
}

export interface IndustrySalesOpportunityRow {
  estimatedValue?: NumericValue
  wonAt?: string | null
  company?: { industry?: string | null } | null
}

const INDUSTRY_COLORS = [
  "var(--primary)",
  "var(--accent)",
  "var(--warning)",
  "var(--destructive)",
  "color-mix(in srgb, var(--primary) 58%, var(--accent))",
  "var(--text-muted)",
] as const

export function buildIndustrySalesShare(
  rows: readonly IndustrySalesOpportunityRow[],
  options: { startDate?: string | null; endDate?: string | null } = {}
): IndustrySalesShare {
  const start = options.startDate ? Date.parse(options.startDate) : Number.NaN
  const end = options.endDate ? Date.parse(options.endDate) : Number.NaN
  const byIndustry = new Map<
    string,
    { label: string; value: number; count: number }
  >()
  let totalCount = 0

  for (const row of rows) {
    const wonAt = row.wonAt ? Date.parse(row.wonAt) : Number.NaN
    if (
      !Number.isFinite(wonAt) ||
      (Number.isFinite(start) && wonAt < start) ||
      (Number.isFinite(end) && wonAt >= end)
    ) {
      continue
    }
    totalCount += 1
    const value = parseFiniteNumber(row.estimatedValue)
    if (value === null || value <= 0) continue
    const label =
      row.company?.industry?.trim() || redesign.industry.noIndustry
    const existing = byIndustry.get(label)
    if (existing) {
      existing.value += value
      existing.count += 1
    } else {
      byIndustry.set(label, { label, value, count: 1 })
    }
  }

  const sorted = [...byIndustry.values()].sort(
    (left, right) =>
      right.value - left.value || left.label.localeCompare(right.label, "fa")
  )
  const totalValueIrr = sorted.reduce((sum, item) => sum + item.value, 0)
  if (totalValueIrr <= 0) {
    return { totalValueIrr: 0, totalCount, industries: [] }
  }

  return {
    totalValueIrr,
    totalCount,
    industries: sorted.map((item, index) => ({
      key: item.label,
      label: item.label,
      count: item.count,
      valueIrr: item.value,
      percentage: (item.value / totalValueIrr) * 100,
      colorVar: INDUSTRY_COLORS[index % INDUSTRY_COLORS.length],
    })),
  }
}

export function groupIndustrySalesForChart(
  share: IndustrySalesShare,
  limit = 5
) {
  if (share.industries.length <= limit + 1) {
    return share.industries
  }
  const visible = share.industries.slice(0, limit)
  const rest = share.industries.slice(limit)
  const value = rest.reduce((sum, item) => sum + item.valueIrr, 0)
  const count = rest.reduce((sum, item) => sum + item.count, 0)
  return [
    ...visible,
    {
      key: "__other__",
      label: redesign.industry.other,
      count,
      valueIrr: value,
      percentage: (value / share.totalValueIrr) * 100,
      colorVar: INDUSTRY_COLORS[INDUSTRY_COLORS.length - 1],
    } satisfies IndustrySalesShareSegment,
  ]
}

export function niceTrendMax(value: number) {
  if (!Number.isFinite(value) || value <= 0) return 1
  const magnitude = 10 ** Math.floor(Math.log10(value))
  const normalized = value / magnitude
  const rounded =
    normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10
  return rounded * magnitude
}

export interface SalesChannelSegment {
  key: "inPerson" | "digikala" | "other" | "legacy"
  label: string
  valueIrr: NumericValue
  percentage: number
  colorVar: string
}

export function buildSalesChannelSegments(
  channels: DashboardSalesChannels | null | undefined
) {
  if (!channels) return { total: 0, segments: [] as SalesChannelSegment[] }
  const entries: Array<{
    key: SalesChannelSegment["key"]
    label: string
    valueIrr: NumericValue
    colorVar: string
  }> = [
    {
      key: "inPerson",
      label: redesign.channels.inPerson,
      valueIrr: channels.wonInPersonAmountIrr,
      colorVar: "var(--primary)",
    },
    {
      key: "digikala",
      label: redesign.channels.digikala,
      valueIrr: channels.wonDigikalaAmountIrr,
      colorVar: "var(--accent)",
    },
    {
      key: "other",
      label: redesign.channels.other,
      valueIrr: channels.wonOtherAmountIrr,
      colorVar: "var(--warning)",
    },
    {
      key: "legacy",
      label: redesign.channels.legacy,
      valueIrr: channels.wonLegacyUnknownAmountIrr,
      colorVar: "var(--text-muted)",
    },
  ]
  const positive = entries
    .map((entry) => ({
      ...entry,
      numeric: parseFiniteNumber(entry.valueIrr) ?? 0,
    }))
    .filter((entry) => entry.numeric > 0)
  const total = positive.reduce((sum, entry) => sum + entry.numeric, 0)
  if (total <= 0) return { total: 0, segments: [] as SalesChannelSegment[] }
  return {
    total,
    segments: positive.map((entry) => ({
      key: entry.key,
      label: entry.label,
      valueIrr: entry.valueIrr,
      percentage: (entry.numeric / total) * 100,
      colorVar: entry.colorVar,
    })),
  }
}

export function formatOverdueDuration(
  value: string | null | undefined,
  now: Date = new Date()
) {
  if (!value) return EMPTY
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return EMPTY
  const diff = now.getTime() - date.getTime()
  if (diff <= 0) return redesign.attention.urgencyNow
  const minutes = Math.floor(diff / 60_000)
  if (minutes < 1) {
    return `${redesign.attention.lessThanMinute} ${redesign.attention.delaySuffix}`
  }
  if (diff < 3_600_000) {
    return `${formatCount(minutes)} ${redesign.units.minute} ${redesign.attention.delaySuffix}`
  }
  if (diff < 86_400_000) {
    const hours = Math.floor(diff / 3_600_000)
    return `${formatCount(hours)} ${redesign.units.hour} ${redesign.attention.delaySuffix}`
  }
  const days = Math.floor(diff / 86_400_000)
  return `${formatCount(days)} ${redesign.units.day} ${redesign.attention.delaySuffix}`
}

export type AttentionQueueItem =
  | {
      key: string
      kind: "opportunity"
      id: string
      title: string
      companyName: string
      route?: string
      overdueMs: number
      overdueSince: string | null
      item: DashboardOverdueOpportunity
    }
  | {
      key: string
      kind: "task"
      id: string
      title: string
      companyName: string
      route?: string
      overdueMs: number
      overdueSince: string | null
      item: DashboardOverdueTask
    }
  | {
      key: string
      kind: "meeting"
      id: string
      title: string
      companyName: string
      route?: string
      overdueMs: number
      overdueSince: string | null
      item: DashboardPastScheduledMeeting
    }

function companyName(company?: { legalName?: string; brandName?: string | null } | null) {
  return company?.brandName?.trim() || company?.legalName?.trim() || redesign.attention.noCompany
}

function overdueMs(value: string | null | undefined, now: Date) {
  if (!value) return 0
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 0
  return Math.max(0, now.getTime() - date.getTime())
}

export function buildAttentionQueue(
  summary: DashboardSummary,
  options: {
    canViewOpportunities: boolean
    canViewTasks: boolean
    canViewMeetings: boolean
    now?: Date
  }
) {
  const now = options.now ?? new Date()
  const items: AttentionQueueItem[] = [
    ...summary.attention.overdueOpportunities.map((item) => ({
      key: `opportunity-${item.id}`,
      kind: "opportunity" as const,
      id: item.id,
      title: item.title,
      companyName: companyName(item.company),
      route: options.canViewOpportunities
        ? `/opportunities/${item.id}`
        : undefined,
      overdueMs: overdueMs(item.expectedCloseDate, now),
      overdueSince: item.expectedCloseDate ?? null,
      item,
    })),
    ...summary.attention.overdueTasks.map((item) => ({
      key: `task-${item.id}`,
      kind: "task" as const,
      id: item.id,
      title: item.title,
      companyName: companyName(item.company),
      route: options.canViewTasks ? `/tasks/${item.id}` : undefined,
      overdueMs: overdueMs(item.dueAt, now),
      overdueSince: item.dueAt ?? null,
      item,
    })),
    ...summary.attention.pastScheduledMeetings.map((item) => ({
      key: `meeting-${item.id}`,
      kind: "meeting" as const,
      id: item.id,
      title: item.title,
      companyName: companyName(item.company),
      route: options.canViewMeetings ? `/meetings/${item.id}` : undefined,
      overdueMs: overdueMs(item.endAt, now),
      overdueSince: item.endAt ?? null,
      item,
    })),
  ]

  const kindOrder: Record<AttentionQueueItem["kind"], number> = {
    opportunity: 0,
    task: 1,
    meeting: 2,
  }
  return items.sort(
    (left, right) =>
      right.overdueMs - left.overdueMs ||
      kindOrder[left.kind] - kindOrder[right.kind]
  )
}

export function getAttentionTotals(summary: DashboardSummary) {
  const count = (apiCount: unknown, listCount: number) =>
    Math.max(parseNonNegativeCount(apiCount), listCount)
  return {
    opportunity: count(
      summary.attention.counts?.overdueOpportunities ??
        summary.forecast.overdueCloseCount,
      summary.attention.overdueOpportunities.length
    ),
    task: count(
      summary.attention.counts?.overdueTasks ??
        summary.current.tasks.overdueCount,
      summary.attention.overdueTasks.length
    ),
    meeting: count(
      summary.attention.counts?.pastScheduledMeetings ??
        summary.current.meetings.pastScheduledCount,
      summary.attention.pastScheduledMeetings.length
    ),
  }
}

export function isAttentionTruncated(summary: DashboardSummary) {
  const totals = getAttentionTotals(summary)
  return (
    totals.opportunity > summary.attention.overdueOpportunities.length ||
    totals.task > summary.attention.overdueTasks.length ||
    totals.meeting > summary.attention.pastScheduledMeetings.length
  )
}

export function formatActivityRelativeTime(
  value: string | null | undefined,
  now: Date = new Date()
) {
  if (!value) return EMPTY
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return EMPTY
  const diff = now.getTime() - date.getTime()
  if (diff < 0) return `${formatJalaliDate(date)} ${format24Hour(date)}`
  if (diff < 60_000) return redesign.activities.now
  if (diff < 3_600_000) {
    return `${formatCount(Math.floor(diff / 60_000))} ${redesign.activities.minutesAgo}`
  }
  if (diff < 86_400_000) {
    return `${formatCount(Math.floor(diff / 3_600_000))} ${redesign.activities.hoursAgo}`
  }
  if (diff < 7 * 86_400_000) {
    return `${formatCount(Math.floor(diff / 86_400_000))} ${redesign.activities.daysAgo}`
  }
  return formatJalaliDate(date)
}

export interface ActivityDayGroup {
  key: string
  label: string
  items: DashboardLatestActivity[]
}

export function groupActivitiesByDay(
  activities: readonly DashboardLatestActivity[],
  options: { now?: Date; limit?: number } = {}
) {
  const now = options.now ?? new Date()
  const limit = options.limit ?? 8
  const todayKey = localDayKey(now)
  const yesterday = new Date(now)
  yesterday.setDate(yesterday.getDate() - 1)
  const yesterdayKey = localDayKey(yesterday)
  const groups = new Map<string, ActivityDayGroup>()

  for (const item of activities.slice(0, limit)) {
    const date = new Date(item.activityDate)
    const itemKey = Number.isNaN(date.getTime()) ? "older" : localDayKey(date)
    const key =
      itemKey === todayKey
        ? "today"
        : itemKey === yesterdayKey
          ? "yesterday"
          : "older"
    const label =
      key === "today"
        ? redesign.activities.today
        : key === "yesterday"
          ? redesign.activities.yesterday
          : redesign.activities.older
    const existing = groups.get(key)
    if (existing) existing.items.push(item)
    else groups.set(key, { key, label, items: [item] })
  }
  return [...groups.values()]
}

export function priorityLabel(value: string | null | undefined) {
  if (!value) return EMPTY
  const labels = redesign.attention.priorities as Record<string, string>
  return labels[value] ?? value
}
