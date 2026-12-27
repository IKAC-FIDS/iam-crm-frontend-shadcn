import { describe, expect, it } from "vitest"

import { createDashboardSummary, createLatestActivities } from "@/test/dashboardFixture"

import type {
  DashboardComparisonMetric,
  DashboardSummary,
} from "../types/dashboard.types"
import {
  formatCount,
  formatIrrBillions,
  formatIrrExact,
  formatPercent,
  formatPlainDecimal,
} from "./dashboardFormatters"
import {
  buildAttentionQueue,
  buildDashboardInsight,
  buildIndustrySalesShare,
  buildMetricDelta,
  buildPortfolioSegments,
  buildSalesChannelSegments,
  buildTrendPoints,
  formatOverdueDuration,
  getAttentionTotals,
  groupActivitiesByDay,
  groupIndustrySalesForChart,
  isAttentionTruncated,
  niceTrendMax,
  parseDashboardFilterState,
} from "./dashboardModel"

function metric(
  overrides: Partial<DashboardComparisonMetric>
): DashboardComparisonMetric {
  return {
    key: "OPPORTUNITIES_WON",
    currentValue: 10,
    comparisonValue: 8,
    percentChange: 25,
    direction: "UP",
    polarity: "HIGHER_IS_BETTER",
    isImprovement: true,
    ...overrides,
  }
}

describe("dashboard money and number formatters", () => {
  it("formats zero and null values safely in Persian", () => {
    expect(formatCount(0)).toBe("۰")
    expect(formatCount(null)).toBe("—")
    expect(formatCount(undefined)).toBe("—")
    expect(formatCount(Number.NaN)).toBe("—")
    expect(formatCount(Number.POSITIVE_INFINITY)).toBe("—")
    expect(formatCount("not-a-number")).toBe("—")

    expect(formatPercent(0)).toBe("۰٪")
    expect(formatPercent(null)).toBe("—")
    expect(formatPercent("12.5")).toBe("۱۲٫۵٪")
    expect(formatPercent("bad")).toBe("—")

    expect(formatIrrBillions(null)).toBe("—")
    expect(formatIrrBillions(undefined)).toBe("—")
    expect(formatIrrBillions("")).toBe("—")
    expect(formatIrrBillions("NaN")).toBe("—")
    expect(formatIrrBillions(Number.POSITIVE_INFINITY)).toBe("—")
    expect(formatIrrBillions("bad")).toBe("—")
    expect(formatIrrBillions("0")).toBe("۰٫۰ میلیارد ریال")
    expect(formatIrrBillions("12500000000")).toBe("۱۲٫۵ میلیارد ریال")
    expect(formatIrrBillions(12_500_000_000)).toBe("۱۲٫۵ میلیارد ریال")

    expect(formatIrrExact(null)).toBe("—")
    expect(formatIrrExact("0")).toBe("۰ ریال")
    expect(formatIrrExact("1250000000")).toContain("ریال")
    expect(formatIrrExact("1250000000")).not.toMatch(/NaN|undefined/)
    expect(formatPlainDecimal("650000.50")).toContain("٫۵")
    expect(formatPlainDecimal(null)).toBe("—")
  })
})

describe("dashboard period deltas", () => {
  it("returns null for missing metrics", () => {
    expect(buildMetricDelta(null)).toBeNull()
    expect(buildMetricDelta(undefined)).toBeNull()
  })

  it("builds positive/negative/unchanged deltas with direction and tone", () => {
    expect(buildMetricDelta(metric({ percentChange: 12.5 }))).toMatchObject({
      tone: "positive",
      direction: "up",
      label: "+۱۲٫۵٪",
    })
    expect(
      buildMetricDelta(
        metric({
          percentChange: -8,
          direction: "DOWN",
          isImprovement: false,
        })
      )
    ).toMatchObject({
      tone: "negative",
      direction: "down",
      label: "−۸٪",
    })
    expect(
      buildMetricDelta(
        metric({
          percentChange: -10,
          direction: "DOWN",
          polarity: "LOWER_IS_BETTER",
          isImprovement: true,
        })
      )
    ).toMatchObject({ tone: "positive", direction: "down" })
    expect(
      buildMetricDelta(
        metric({
          percentChange: 0,
          direction: "UNCHANGED",
        })
      )
    ).toMatchObject({
      tone: "neutral",
      direction: "flat",
      label: "بدون تغییر",
    })
  })

  it("handles unavailable comparison and missing improvement metadata", () => {
    const unavailable = buildMetricDelta(metric({ percentChange: null }))
    expect(unavailable).toMatchObject({ tone: "neutral", label: "—" })
    const unknownPolarity = buildMetricDelta(
      metric({ isImprovement: undefined, polarity: "HIGHER_IS_BETTER" })
    )
    expect(unknownPolarity).toMatchObject({ tone: "neutral", direction: "up" })
  })
})

describe("dashboard portfolio segments", () => {
  it("derives the residual segment with no fake monetary value", () => {
    const summary = createDashboardSummary()
    const result = buildPortfolioSegments({
      ...summary.portfolio,
      onHold: undefined,
    })
    expect(result.totalCount).toBe(10)
    expect(result.segments.map((segment) => segment.count)).toEqual([4, 3, 1, 2])
    expect(
      result.segments.reduce((sum, segment) => sum + segment.count, 0)
    ).toBe(result.totalCount)
    expect(
      result.segments.reduce((sum, segment) => sum + segment.percentage, 0)
    ).toBeCloseTo(100)
    const other = result.segments.find((segment) => segment.key === "other")
    expect(other).toMatchObject({
      count: 2,
      percentage: 20,
      valueIrr: null,
      hasValue: false,
      isDerived: true,
    })
  })

  it("uses explicit onHold value only when it covers the residual", () => {
    const summary = createDashboardSummary()
    const explicit = buildPortfolioSegments({
      ...summary.portfolio,
      onHold: { count: 2, estimatedValueIrr: "3000000000", percentage: 20 },
    })
    expect(
      explicit.segments.find((segment) => segment.key === "other")
    ).toMatchObject({
      count: 2,
      valueIrr: "3000000000",
      hasValue: true,
    })

    const mismatched = buildPortfolioSegments({
      ...summary.portfolio,
      onHold: { count: 1, estimatedValueIrr: "3000000000", percentage: 10 },
    })
    const other = mismatched.segments.find(
      (segment) => segment.key === "other"
    )
    expect(other).toMatchObject({ count: 2, valueIrr: null, hasValue: false })
    expect(
      mismatched.segments.reduce((sum, segment) => sum + segment.count, 0)
    ).toBe(10)
  })

  it("always sums counts to total even with overlapping inputs", () => {
    const summary = createDashboardSummary()
    const overlapping = buildPortfolioSegments({
      total: { count: 5, estimatedValueIrr: "100" },
      active: { count: 4, estimatedValueIrr: "50", percentage: 80 },
      won: { count: 4, estimatedValueIrr: "50", percentage: 80 },
      lost: { count: 2, estimatedValueIrr: "10", percentage: 40 },
      onHold: null,
    })
    expect(overlapping.segments.map((segment) => segment.count)).toEqual([
      4, 1, 0, 0,
    ])
    expect(
      overlapping.segments.reduce((sum, segment) => sum + segment.count, 0)
    ).toBe(5)
    expect(
      overlapping.segments.reduce((sum, segment) => sum + segment.percentage, 0)
    ).toBeCloseTo(100)

    const empty = buildPortfolioSegments({
      ...summary.portfolio,
      total: { count: 0, estimatedValueIrr: "0" },
      active: { count: 0, estimatedValueIrr: "0", percentage: 0 },
      won: { count: 0, estimatedValueIrr: "0", percentage: 0 },
      lost: { count: 0, estimatedValueIrr: "0", percentage: 0 },
      onHold: null,
    })
    expect(empty.totalCount).toBe(0)
    expect(empty.segments.every((segment) => segment.percentage === 0)).toBe(
      true
    )
    expect(
      empty.segments.reduce((sum, segment) => sum + segment.percentage, 0)
    ).toBe(0)
  })
})

describe("dashboard trend series", () => {
  const points = [
    {
      periodStart: "2026-01-21T00:00:00.000Z",
      periodEnd: "2026-02-20T00:00:00.000Z",
      createdCount: 3,
      wonCount: 2,
      lostCount: 1,
      createdValueIrr: "3000000000",
      wonValueIrr: "2000000000",
      lostValueIrr: "1000000000",
    },
  ]

  it("uses the correct count fields in count mode", () => {
    const [point] = buildTrendPoints(points, "count")
    expect(point).toMatchObject({
      created: 3,
      won: 2,
      lost: 1,
      createdRaw: 3,
      wonRaw: 2,
      lostRaw: 1,
    })
    expect(point.label.length).toBeGreaterThan(0)
    expect(point.title.length).toBeGreaterThan(0)
  })

  it("uses the correct value fields in value mode", () => {
    const [point] = buildTrendPoints(points, "value")
    expect(point).toMatchObject({
      created: 3_000_000_000,
      won: 2_000_000_000,
      lost: 1_000_000_000,
      createdRaw: "3000000000",
      wonRaw: "2000000000",
      lostRaw: "1000000000",
    })
    expect(niceTrendMax(0)).toBe(1)
    expect(niceTrendMax(130)).toBe(200)
  })
})

describe("dashboard sales channels", () => {
  it("hides when no meaningful channel data exists", () => {
    expect(buildSalesChannelSegments(null).segments).toEqual([])
    expect(
      buildSalesChannelSegments({
        wonInPersonAmountIrr: "0",
        wonDigikalaAmountIrr: null,
        wonOtherAmountIrr: "bad",
        wonLegacyUnknownAmountIrr: undefined,
      }).segments
    ).toEqual([])
  })

  it("computes shares for positive channels", () => {
    const result = buildSalesChannelSegments({
      wonInPersonAmountIrr: "200",
      wonDigikalaAmountIrr: "100",
      wonOtherAmountIrr: "100",
      wonLegacyUnknownAmountIrr: "0",
    })
    expect(result.total).toBe(400)
    expect(result.segments.map((segment) => segment.key)).toEqual([
      "inPerson",
      "digikala",
      "other",
    ])
    expect(
      result.segments.reduce((sum, segment) => sum + segment.percentage, 0)
    ).toBeCloseTo(100)
  })
})

describe("dashboard industry sales share", () => {
  const rows = [
    {
      estimatedValue: "6000000000",
      wonAt: "2026-12-10T10:00:00.000Z",
      company: { industry: "فناوری" },
    },
    {
      estimatedValue: "2000000000",
      wonAt: "2026-12-12T10:00:00.000Z",
      company: { industry: "فناوری" },
    },
    {
      estimatedValue: "2000000000",
      wonAt: "2026-12-11T10:00:00.000Z",
      company: null,
    },
    {
      estimatedValue: "0",
      wonAt: "2026-12-11T10:00:00.000Z",
      company: { industry: "بانک" },
    },
    {
      estimatedValue: "999",
      wonAt: "2026-11-01T10:00:00.000Z",
      company: { industry: "قدیمی" },
    },
    {
      estimatedValue: "999",
      wonAt: "2026-12-27T00:00:00.000Z",
      company: { industry: "مرزی" },
    },
    {
      estimatedValue: null,
      wonAt: "2026-12-15T10:00:00.000Z",
      company: { industry: "بدون ارزش" },
    },
    {
      estimatedValue: "100",
      wonAt: null,
      company: { industry: "بدون تاریخ" },
    },
  ]

  it("groups won sales by company industry within the period", () => {
    const share = buildIndustrySalesShare(rows, {
      startDate: "2026-11-28T00:00:00.000Z",
      endDate: "2026-12-27T00:00:00.000Z",
    })
    expect(share.totalCount).toBe(5)
    expect(share.totalValueIrr).toBe(10_000_000_000)
    expect(share.industries.map((item) => item.label)).toEqual([
      "فناوری",
      "بدون صنعت",
    ])
    expect(share.industries[0]).toMatchObject({
      count: 2,
      valueIrr: 8_000_000_000,
      percentage: 80,
    })
    expect(share.industries[1]).toMatchObject({
      count: 1,
      valueIrr: 2_000_000_000,
      percentage: 20,
    })
    expect(
      share.industries.reduce((sum, item) => sum + item.percentage, 0)
    ).toBeCloseTo(100)
  })

  it("returns an empty share for no positive sales", () => {
    const share = buildIndustrySalesShare(
      [
        {
          estimatedValue: "0",
          wonAt: "2026-12-10T10:00:00.000Z",
          company: { industry: "فناوری" },
        },
      ],
      {
        startDate: "2026-11-28T00:00:00.000Z",
        endDate: "2026-12-27T00:00:00.000Z",
      }
    )
    expect(share.industries).toEqual([])
    expect(share.totalValueIrr).toBe(0)
    expect(share.totalCount).toBe(1)
  })

  it("aggregates tail industries into the other segment", () => {
    const share = buildIndustrySalesShare(
      Array.from({ length: 7 }, (_, index) => ({
        estimatedValue: String((7 - index) * 1_000_000_000),
        wonAt: "2026-12-10T10:00:00.000Z",
        company: { industry: `صنعت ${index + 1}` },
      })),
      {
        startDate: "2026-11-28T00:00:00.000Z",
        endDate: "2026-12-27T00:00:00.000Z",
      }
    )
    const grouped = groupIndustrySalesForChart(share, 5)
    expect(grouped).toHaveLength(6)
    expect(grouped.at(-1)).toMatchObject({
      label: "سایر صنایع",
      valueIrr: 3_000_000_000,
      count: 2,
    })
    expect(
      grouped.reduce((sum, item) => sum + item.percentage, 0)
    ).toBeCloseTo(100)
  })
})

describe("dashboard attention queue", () => {
  const now = new Date("2026-12-27T12:00:00.000Z")
  const summary: DashboardSummary = {
    ...createDashboardSummary(),
    attention: {
      counts: {
        overdueOpportunities: 3,
        overdueTasks: 2,
        pastScheduledMeetings: 1,
      },
      overdueOpportunities: [
        {
          id: "opp-1",
          title: "فرصت عقب‌افتاده",
          company: { id: "company-1", legalName: "شرکت آزمون" },
          owner: { id: "user-1", fullName: "سارا محمدی" },
          stage: { id: "stage-1", label: "ارائه پیشنهاد" },
          expectedCloseDate: "2026-12-24T12:00:00.000Z",
          estimatedValue: "1000000000",
          probability: 60,
        },
      ],
      overdueTasks: [
        {
          id: "task-1",
          title: "کار معوق",
          priority: "HIGH",
          dueAt: "2026-12-27T09:00:00.000Z",
          assignedTo: { id: "user-2", fullName: "علی رضایی" },
          company: { id: "company-1", legalName: "شرکت آزمون" },
        },
      ],
      pastScheduledMeetings: [
        {
          id: "meeting-1",
          title: "جلسه انجام‌نشده",
          startAt: "2026-12-27T09:00:00.000Z",
          endAt: "2026-12-27T10:00:00.000Z",
          company: { id: "company-1", legalName: "شرکت آزمون" },
          organizer: { id: "user-1", fullName: "سارا محمدی" },
        },
      ],
    },
  }

  it("sorts by overdue duration and gates routes by permission", () => {
    const queue = buildAttentionQueue(summary, {
      canViewOpportunities: false,
      canViewTasks: true,
      canViewMeetings: false,
      now,
    })
    expect(queue.map((item) => item.kind)).toEqual([
      "opportunity",
      "task",
      "meeting",
    ])
    expect(queue.find((item) => item.kind === "opportunity")?.route).toBe(
      undefined
    )
    expect(queue.find((item) => item.kind === "task")?.route).toBe(
      "/tasks/task-1"
    )
    expect(queue.find((item) => item.kind === "meeting")?.route).toBe(undefined)
  })

  it("uses API totals and detects truncation", () => {
    expect(getAttentionTotals(summary)).toEqual({
      opportunity: 3,
      task: 2,
      meeting: 1,
    })
    expect(isAttentionTruncated(summary)).toBe(true)

    const withoutCounts: DashboardSummary = {
      ...summary,
      attention: { ...summary.attention, counts: undefined },
    }
    expect(getAttentionTotals(withoutCounts)).toEqual({
      opportunity: 2,
      task: 2,
      meeting: 1,
    })
  })

  it("formats Persian overdue durations", () => {
    expect(
      formatOverdueDuration("2026-12-27T11:59:40.000Z", now)
    ).toBe("کمتر از یک دقیقه تأخیر")
    expect(formatOverdueDuration("2026-12-27T11:35:00.000Z", now)).toBe(
      "۲۵ دقیقه تأخیر"
    )
    expect(formatOverdueDuration("2026-12-27T09:00:00.000Z", now)).toBe(
      "۳ ساعت تأخیر"
    )
    expect(formatOverdueDuration("2026-12-25T12:00:00.000Z", now)).toBe(
      "۲ روز تأخیر"
    )
    expect(formatOverdueDuration("2026-12-28T12:00:00.000Z", now)).toBe(
      "همین حالا"
    )
    expect(formatOverdueDuration(null, now)).toBe("—")
    expect(formatOverdueDuration("bad-date", now)).toBe("—")
  })
})

describe("dashboard latest activities grouping", () => {
  it("groups into today, yesterday and older with a limit", () => {
    const activities = createLatestActivities()
    const now = new Date()
    const groups = groupActivitiesByDay(activities, { now, limit: 6 })
    expect(groups.map((group) => group.label)).toEqual([
      "امروز",
      "دیروز",
      "قدیمی‌تر",
    ])
    expect(groups.map((group) => group.items.length)).toEqual([1, 1, 1])
    const limited = groupActivitiesByDay(activities, { now, limit: 1 })
    expect(limited).toHaveLength(1)
    expect(limited[0].items).toHaveLength(1)
  })
})

describe("dashboard filters and insight", () => {
  it("parses quick range, custom range and ownership scope from the URL", () => {
    const now = new Date(2026, 11, 27, 15, 0)
    expect(
      parseDashboardFilterState("?range=7&ownershipScope=team", now)
    ).toEqual({
      rangeKey: "7",
      startDate: "2026-12-21",
      endDate: "2026-12-27",
      ownershipScope: "team",
    })
    expect(
      parseDashboardFilterState(
        "?startDate=2026-12-01&endDate=2026-12-10&ownershipScope=mine",
        now
      )
    ).toEqual({
      rangeKey: "custom",
      startDate: "2026-12-01",
      endDate: "2026-12-10",
      ownershipScope: "mine",
    })
    expect(parseDashboardFilterState("?ownershipScope=bad", now)).toEqual({
      rangeKey: "30",
      startDate: "2026-11-28",
      endDate: "2026-12-27",
      ownershipScope: "mine",
    })
    expect(parseDashboardFilterState("", now)).toMatchObject({
      ownershipScope: "mine",
    })
  })

  it("builds a data-driven Persian insight sentence", () => {
    const summary = createDashboardSummary()
    const insight = buildDashboardInsight(summary, {
      canViewFinancials: false,
    })
    expect(insight).toContain("۳ کار امروز سررسید دارد")
    expect(insight).toContain("۲ کار عقب‌افتاده است")
    expect(insight).toContain("۴ فرصت فعال داری")

    const quiet: DashboardSummary = {
      ...summary,
      current: {
        ...summary.current,
        activeOpportunities: {
          ...summary.current.activeOpportunities,
          count: 0,
        },
        tasks: { ...summary.current.tasks, overdueCount: 0, dueTodayCount: 0 },
      },
      forecast: { ...summary.forecast, overdueCloseCount: 0 },
    }
    expect(
      buildDashboardInsight(quiet, { canViewFinancials: true })
    ).toContain("پایپ‌لاین فعالی نداری")
  })
})
