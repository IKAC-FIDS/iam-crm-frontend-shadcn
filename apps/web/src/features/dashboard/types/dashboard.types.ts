export type NumericValue = number | string | null | undefined

export interface DashboardDateRange {
  startDate: string
  endDate: string
}

export interface DashboardTrendPoint {
  periodStart: string
  periodEnd: string
  createdCount: number
  wonCount: number
  lostCount: number
  createdValueIrr: NumericValue
  wonValueIrr: NumericValue
  lostValueIrr: NumericValue
}

export interface DashboardComparisonMetric {
  key: string
  currentValue: NumericValue
  comparisonValue: NumericValue
  percentChange: number | null
  direction: "UP" | "DOWN" | "UNCHANGED" | string
  polarity: "HIGHER_IS_BETTER" | "LOWER_IS_BETTER" | "NEUTRAL" | string
  isImprovement: boolean | null
}

export interface DashboardDataQuality {
  overallScore: NumericValue
  criticalIssueCount: number
  highIssueCount: number
  totalIssueOccurrences: number
  /** Optional additive fields for future API expansion. */
  missingValueCount?: number
  missingProbabilityCount?: number
  missingCloseDateCount?: number
  staleUsdProductCount?: number
  currentExchangeRate?: NumericValue
  currentExchangeRateValidFrom?: string | null
}

export interface DashboardCatalog {
  activeProductCount: number
  usdProductCount: number
  irrProductCount: number
  currentExchangeRate: NumericValue
  currentExchangeRateValidFrom: string | null
  staleUsdProductCount: number
}

export interface DashboardSalesChannels {
  wonInPersonAmountIrr: NumericValue
  wonDigikalaAmountIrr: NumericValue
  wonOtherAmountIrr: NumericValue
  wonLegacyUnknownAmountIrr: NumericValue
}

export interface DashboardOverdueOpportunity {
  id: string
  title: string
  company?: {
    id?: string
    legalName: string
    brandName?: string | null
  } | null
  owner?: { id?: string; fullName: string } | null
  stage?: { id?: string; code?: string; label: string } | null
  expectedCloseDate: string | null
  estimatedValue?: NumericValue
  probability?: NumericValue
}

export interface DashboardOverdueTask {
  id: string
  title: string
  status?: string | null
  priority?: string | null
  dueAt: string | null
  assignedTo?: { id?: string; fullName: string } | null
  opportunity?: { id: string; title: string } | null
  company?: {
    id?: string
    legalName: string
    brandName?: string | null
  } | null
}

export interface DashboardPastScheduledMeeting {
  id: string
  title: string
  startAt?: string | null
  endAt: string | null
  company?: {
    id?: string
    legalName: string
    brandName?: string | null
  } | null
  opportunity?: { id: string; title: string } | null
  organizer?: { id?: string; fullName: string } | null
}

export interface DashboardSummary {
  generatedAt: string
  period: DashboardDateRange
  current: {
    activeOpportunities: {
      count: number
      estimatedValueIrr: NumericValue
      weightedValueIrr: NumericValue
      missingValueCount: number
      missingProbabilityCount: number
    }
    tasks: {
      openCount: number
      overdueCount: number
      dueTodayCount: number
      dueNextSevenDaysCount: number
    }
    meetings: {
      todayCount: number
      upcomingSevenDaysCount: number
      pastScheduledCount: number
    }
  }
  periodPerformance: {
    opportunities: {
      createdCount: number
      wonCount: number
      lostCount: number
      wonEstimatedValueIrr: NumericValue
      winRate: NumericValue
    }
    tasks: {
      createdCount?: number
      completedCount?: number
      cancelledCount?: number
      dueCount?: number
      onTimeCompletedCount?: number
      lateCompletedCount?: number
      completedWithoutDueDateCount?: number
      onTimeCompletionRate?: NumericValue
      averageCompletionHours?: NumericValue
    }
    meetings: {
      totalCount: number
      completedCount: number
      cancelledCount: number
      pastScheduledCount: number
      executionRate: NumericValue
    }
  }
  forecast: {
    horizonStartDate: string
    horizonEndDate: string
    opportunityCount: number
    estimatedValueIrr: NumericValue
    weightedValueIrr: NumericValue
    overdueCloseCount: number
    withoutCloseDateCount: number
  }
  attention: {
    overdueOpportunities: DashboardOverdueOpportunity[]
    overdueTasks: DashboardOverdueTask[]
    pastScheduledMeetings: DashboardPastScheduledMeeting[]
    counts?: {
      overdueOpportunities?: number
      overdueTasks?: number
      pastScheduledMeetings?: number
    }
  }
  portfolio: {
    total: { count: number; estimatedValueIrr: NumericValue }
    active: { count: number; estimatedValueIrr: NumericValue; percentage: NumericValue }
    won: { count: number; estimatedValueIrr: NumericValue; percentage: NumericValue }
    lost: { count: number; estimatedValueIrr: NumericValue; percentage: NumericValue }
    /** Optional additive API field; when absent the UI derives the residual. */
    onHold?: {
      count?: number
      estimatedValueIrr?: NumericValue
      percentage?: NumericValue
    } | null
  }
  opportunityTrend12m: DashboardTrendPoint[]
  periodComparison?: {
    currentPeriod: DashboardDateRange
    comparisonPeriod: DashboardDateRange
    metrics: DashboardComparisonMetric[]
  } | null
  dataQuality: DashboardDataQuality | null
  catalog?: DashboardCatalog | null
  salesChannels?: DashboardSalesChannels | null
  /** Intentionally present in the API contract and intentionally not rendered. */
  finance?: unknown
}

export type DashboardOwnershipScope =
  | "all"
  | "mine"
  | "team"
  | "unassigned"

export interface DashboardSummaryQuery {
  startDate?: string
  endDate?: string
  ownershipScope?: DashboardOwnershipScope
}

export interface DashboardLatestActivity {
  id: string
  type: string
  typeLabel?: string | null
  title: string
  outcome?: string | null
  description?: string | null
  activityDate: string
  person?: {
    id?: string
    fullName: string
    title?: string | null
    department?: string | null
  } | null
  company?: {
    id?: string
    legalName: string
    brandName?: string | null
    logoObjectKey?: string | null
  } | null
  task?: { id?: string; title?: string | null } | null
  opportunity?: { id?: string; title?: string | null } | null
  targetType?: string | null
  createdBy?: {
    id?: string
    fullName: string
    email?: string | null
  } | null
}
