import type {
  DashboardLatestActivity,
  DashboardSummary,
} from "@/features/dashboard/types/dashboard.types"

const HOUR = 3_600_000
const DAY = 86_400_000

function localNoon(daysAgo: number) {
  const date = new Date()
  date.setHours(12, 0, 0, 0)
  date.setDate(date.getDate() - daysAgo)
  return date
}

function monthPoint(index: number) {
  const year = 2026
  const month = index % 12
  const start = new Date(Date.UTC(year, month, 1))
  const end = new Date(Date.UTC(year, month + 1, 1))
  const created = 2 + (index % 4)
  const won = 1 + (index % 2)
  const lost = index % 2
  return {
    periodStart: start.toISOString(),
    periodEnd: end.toISOString(),
    createdCount: created,
    wonCount: won,
    lostCount: lost,
    createdValueIrr: String(created * 100_000_000_000),
    wonValueIrr: String(won * 80_000_000_000),
    lostValueIrr: String(lost * 20_000_000_000),
  }
}

export function createDashboardSummary(): DashboardSummary {
  const now = Date.now()
  return {
    generatedAt: new Date(now).toISOString(),
    period: {
      startDate: "2026-11-28T00:00:00.000Z",
      endDate: "2026-12-27T00:00:00.000Z",
    },
    current: {
      activeOpportunities: {
        count: 4,
        estimatedValueIrr: "15000000000",
        weightedValueIrr: "9000000000",
        missingValueCount: 1,
        missingProbabilityCount: 2,
      },
      tasks: {
        openCount: 6,
        overdueCount: 2,
        dueTodayCount: 3,
        dueNextSevenDaysCount: 5,
      },
      meetings: {
        todayCount: 1,
        upcomingSevenDaysCount: 2,
        pastScheduledCount: 1,
      },
    },
    periodPerformance: {
      opportunities: {
        createdCount: 5,
        wonCount: 2,
        lostCount: 1,
        wonEstimatedValueIrr: "4000000000",
        winRate: 66.7,
      },
      tasks: {},
      meetings: {
        totalCount: 4,
        completedCount: 3,
        cancelledCount: 0,
        pastScheduledCount: 1,
        executionRate: 75,
      },
    },
    forecast: {
      horizonStartDate: "2026-12-27T00:00:00.000Z",
      horizonEndDate: "2027-03-27T00:00:00.000Z",
      opportunityCount: 3,
      estimatedValueIrr: "8000000000",
      weightedValueIrr: "5000000000",
      overdueCloseCount: 2,
      withoutCloseDateCount: 1,
    },
    attention: {
      counts: {
        overdueOpportunities: 6,
        overdueTasks: 5,
        pastScheduledMeetings: 4,
      },
      overdueOpportunities: [
        {
          id: "opp-1",
          title: "فرصت آزمون یک",
          company: {
            id: "company-1",
            legalName: "شرکت آزمون",
            brandName: "برند آزمون",
          },
          owner: { id: "user-1", fullName: "سارا محمدی" },
          stage: { id: "stage-1", code: "PROPOSAL", label: "ارائه پیشنهاد" },
          expectedCloseDate: new Date(now - 2 * DAY).toISOString(),
          estimatedValue: "2500000000",
          probability: 60,
        },
      ],
      overdueTasks: [
        {
          id: "task-1",
          title: "کار آزمون",
          status: "OPEN",
          priority: "HIGH",
          dueAt: new Date(now - DAY).toISOString(),
          assignedTo: { id: "user-2", fullName: "علی رضایی" },
          opportunity: { id: "opp-1", title: "فرصت آزمون یک" },
          company: { id: "company-1", legalName: "شرکت آزمون" },
        },
      ],
      pastScheduledMeetings: [
        {
          id: "meeting-1",
          title: "جلسه آزمون",
          startAt: new Date(now - 4 * HOUR).toISOString(),
          endAt: new Date(now - 3 * HOUR).toISOString(),
          company: { id: "company-1", legalName: "شرکت آزمون" },
          organizer: { id: "user-1", fullName: "سارا محمدی" },
        },
      ],
    },
    portfolio: {
      total: { count: 10, estimatedValueIrr: "30000000000" },
      active: { count: 4, estimatedValueIrr: "15000000000", percentage: 40 },
      won: { count: 3, estimatedValueIrr: "10000000000", percentage: 30 },
      lost: { count: 1, estimatedValueIrr: "2000000000", percentage: 10 },
      onHold: { count: 2, estimatedValueIrr: "3000000000", percentage: 20 },
    },
    opportunityTrend12m: Array.from({ length: 12 }, (_, index) =>
      monthPoint(index)
    ),
    periodComparison: {
      currentPeriod: {
        startDate: "2026-11-28T00:00:00.000Z",
        endDate: "2026-12-27T00:00:00.000Z",
      },
      comparisonPeriod: {
        startDate: "2026-10-29T00:00:00.000Z",
        endDate: "2026-11-27T00:00:00.000Z",
      },
      metrics: [
        {
          key: "OPPORTUNITIES_WON_VALUE_IRR",
          currentValue: "4000000000",
          comparisonValue: "3200000000",
          percentChange: 25,
          direction: "UP",
          polarity: "HIGHER_IS_BETTER",
          isImprovement: true,
        },
        {
          key: "OPPORTUNITIES_WON",
          currentValue: 2,
          comparisonValue: 2,
          percentChange: 0,
          direction: "UNCHANGED",
          polarity: "HIGHER_IS_BETTER",
          isImprovement: true,
        },
      ],
    },
    dataQuality: {
      overallScore: 92.5,
      criticalIssueCount: 1,
      highIssueCount: 2,
      totalIssueOccurrences: 5,
    },
    catalog: {
      activeProductCount: 8,
      usdProductCount: 3,
      irrProductCount: 5,
      currentExchangeRate: "650000",
      currentExchangeRateValidFrom: "2026-12-01T00:00:00.000Z",
      staleUsdProductCount: 2,
    },
    salesChannels: {
      wonInPersonAmountIrr: "2000000000",
      wonDigikalaAmountIrr: "1000000000",
      wonOtherAmountIrr: "500000000",
      wonLegacyUnknownAmountIrr: "0",
    },
    finance: {
      outstandingAmountIrr: "999999999999999",
      note: "FINANCE_SHOULD_NOT_RENDER",
    },
  }
}

export function createLatestActivities(): DashboardLatestActivity[] {
  return [
    {
      id: "act-1",
      type: "CALL",
      typeLabel: "تماس تلفنی",
      title: "پیگیری پیشنهاد",
      outcome: "نیاز به جلسه فنی",
      description: "توضیح تماس با مشتری",
      activityDate: localNoon(0).toISOString(),
      person: { id: "person-1", fullName: "علی رضایی" },
      company: {
        id: "company-1",
        legalName: "شرکت آزمون",
        brandName: "برند آزمون",
      },
      task: null,
      opportunity: { id: "opp-1", title: "فرصت آزمون یک" },
      targetType: "COMPANY",
      createdBy: { id: "user-1", fullName: "سارا محمدی" },
    },
    {
      id: "act-2",
      type: "EMAIL",
      typeLabel: null,
      title: "ارسال ایمیل پیگیری",
      outcome: null,
      description: null,
      activityDate: localNoon(1).toISOString(),
      person: null,
      company: { id: "company-1", legalName: "شرکت آزمون" },
      task: null,
      opportunity: null,
      targetType: "COMPANY",
      createdBy: null,
    },
    {
      id: "act-3",
      type: "STAGE_CHANGE",
      typeLabel: "تغییر مرحله",
      title: "PROPOSAL -> NEGOTIATION",
      outcome: null,
      description: null,
      activityDate: localNoon(3).toISOString(),
      person: null,
      company: { id: "company-1", legalName: "شرکت آزمون" },
      task: null,
      opportunity: null,
      targetType: "COMPANY",
      createdBy: null,
    },
  ]
}
