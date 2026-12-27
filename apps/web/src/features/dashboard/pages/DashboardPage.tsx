import {
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react"
import { useQueryClient } from "@tanstack/react-query"
import { BriefcaseBusiness } from "lucide-react"
import { useSearchParams } from "react-router-dom"

import { ErrorState } from "@/components/shared/ErrorState"
import { SurfaceCard } from "@/components/shared/SurfaceCard"
import { uiText } from "@/config/uiText"
import { operationsKeys } from "@/features/operations/hooks/useOperationsWorkspace"
import { OperationsWorkspace } from "@/features/operations/components/OperationsWorkspace"
import { getApiErrorMessage } from "@/lib/apiResponse"
import { canViewFinancials as hasFinancialVisibility } from "@/lib/permissions"
import { useAuthStore } from "@/store/authStore"

import { DashboardHeader } from "../components/DashboardHeader"
import {
  DashboardKpiGrid,
  DashboardTodayStrip,
} from "../components/DashboardKpis"
import {
  AttentionPanel,
  DashboardSkeleton,
  LatestActivitiesPanel,
} from "../components/DashboardPanels"
import { IndustrySalesCard } from "../components/IndustrySalesCard"
import {
  OpportunityStatusDonut,
  OpportunityTrendChart,
} from "../components/DashboardVisuals"
import {
  useDashboardLatestActivities,
  useDashboardSummary,
} from "../hooks/useDashboard"
import type { DashboardSummaryQuery } from "../types/dashboard.types"
import {
  getComparisonPeriodLabel,
  getGlobalPeriodLabel,
  isQuickRange,
  parseDashboardFilterState,
  type DashboardQuickRange,
} from "../utils/dashboardModel"

function hasPermission(permissions: string[], permission: string) {
  return permissions.includes(permission)
}

const text = uiText.dashboard.redesign
const errors = uiText.dashboard.errors

export function DashboardPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const user = useAuthStore((state) => state.user)
  const permissions = user?.permissions ?? []

  const canViewReports = hasPermission(permissions, "report:view")
  const canViewFinancials = hasFinancialVisibility(permissions)
  const canViewActivities =
    canViewReports && hasPermission(permissions, "activity:view")
  const canViewOpportunities = hasPermission(permissions, "opportunity:view")
  const canViewTasks = hasPermission(permissions, "task:view")
  const canViewMeetings = hasPermission(permissions, "meeting:view")
  const canViewCompanies = hasPermission(permissions, "company:view")
  const canCreateActivity = hasPermission(permissions, "activity:create")
  const canViewOperationsWorkspace =
    canViewCompanies ||
    canViewTasks ||
    canViewMeetings ||
    canViewOpportunities
  const queryClient = useQueryClient()

  const filters = useMemo(
    () => parseDashboardFilterState(searchParams),
    [searchParams]
  )
  const summaryQueryParams = useMemo<DashboardSummaryQuery>(
    () => ({
      startDate: filters.startDate,
      endDate: filters.endDate,
      ownershipScope: filters.ownershipScope,
    }),
    [filters.startDate, filters.endDate, filters.ownershipScope]
  )

  const summaryQuery = useDashboardSummary(
    canViewReports,
    summaryQueryParams
  )
  const activitiesQuery = useDashboardLatestActivities(canViewActivities)
  const summary = summaryQuery.data

  const [refreshStatus, setRefreshStatus] = useState("")
  const [manualRefreshing, setManualRefreshing] = useState(false)
  const statusTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(
    () => () => {
      if (statusTimer.current) clearTimeout(statusTimer.current)
    },
    []
  )

  const announceRefresh = (message: string) => {
    setRefreshStatus(message)
    if (statusTimer.current) clearTimeout(statusTimer.current)
    statusTimer.current = setTimeout(() => setRefreshStatus(""), 4000)
  }

  const refreshing =
    manualRefreshing ||
    (canViewReports &&
      summaryQuery.isFetching &&
      !summaryQuery.isPending) ||
    (canViewActivities &&
      activitiesQuery.isFetching &&
      !activitiesQuery.isPending)

  const handleRefresh = async () => {
    if (refreshing) return
    const requests: Array<Promise<unknown>> = []
    if (canViewReports) requests.push(summaryQuery.refetch())
    if (canViewActivities) requests.push(activitiesQuery.refetch())
    if (canViewOperationsWorkspace)
      requests.push(
        queryClient.invalidateQueries({ queryKey: operationsKeys.all })
      )
    if (canViewReports && canViewFinancials && canViewOpportunities)
      requests.push(
        queryClient.invalidateQueries({
          queryKey: ["dashboard", "industry-sales"],
        })
      )
    if (!requests.length) return
    setManualRefreshing(true)
    try {
      const results = await Promise.all(requests)
      const failed = results.some((result) => {
        if (!result || typeof result !== "object") return false
        return Boolean(
          ("isError" in result && result.isError) ||
            ("error" in result && result.error)
        )
      })
      announceRefresh(
        failed ? text.header.refreshFailed : text.header.refreshDone
      )
    } catch {
      announceRefresh(text.header.refreshFailed)
    } finally {
      setManualRefreshing(false)
    }
  }

  const handleActivitySaved = async () => {
    const requests: Array<Promise<unknown>> = []
    if (canViewReports) requests.push(summaryQuery.refetch())
    if (canViewActivities) requests.push(activitiesQuery.refetch())
    if (canViewOperationsWorkspace)
      requests.push(
        queryClient.invalidateQueries({ queryKey: operationsKeys.all })
      )
    if (canViewReports && canViewFinancials && canViewOpportunities)
      requests.push(
        queryClient.invalidateQueries({
          queryKey: ["dashboard", "industry-sales"],
        })
      )
    await Promise.all(requests)
  }

  const handleRangeChange = (days: DashboardQuickRange) => {
    const next = new URLSearchParams(searchParams)
    next.set("range", String(days))
    next.delete("startDate")
    next.delete("endDate")
    setSearchParams(next)
  }

  const handleCustomRangeChange = (
    range: { startDate: string; endDate: string } | null
  ) => {
    const next = new URLSearchParams(searchParams)
    if (range) {
      next.set("startDate", range.startDate)
      next.set("endDate", range.endDate)
      next.delete("range")
    } else {
      next.delete("startDate")
      next.delete("endDate")
      if (!isQuickRange(next.get("range"))) next.set("range", "30")
    }
    setSearchParams(next)
  }

  const handleScopeChange = (
    scope: typeof filters.ownershipScope
  ) => {
    const next = new URLSearchParams(searchParams)
    next.set("ownershipScope", scope)
    setSearchParams(next)
  }

  const periodLabel = getGlobalPeriodLabel(filters.rangeKey, filters, summary)
  const comparisonRange = getComparisonPeriodLabel(summary)

  return (
    <div className="grid min-w-0 gap-4 pb-6 sm:gap-5">
      <DashboardHeader
        userName={user?.fullName}
        summary={summary}
        filters={filters}
        periodLabel={periodLabel}
        canViewFinancials={canViewFinancials}
        canViewOpportunities={canViewOpportunities}
        canViewCompanies={canViewCompanies}
        canCreateActivity={canCreateActivity}
        canRefresh={
          canViewReports || canViewActivities || canViewOperationsWorkspace
        }
        insightFallback={
          canViewReports
            ? errors.summaryFallback
            : uiText.dashboard.hero.limitedDescription
        }
        refreshing={refreshing}
        refreshStatus={refreshStatus}
        onRefresh={handleRefresh}
        onRangeChange={handleRangeChange}
        onCustomRangeChange={handleCustomRangeChange}
        onScopeChange={handleScopeChange}
        onActivitySaved={handleActivitySaved}
      />

      {!canViewReports ? (
        <SurfaceCard className="dashboard-reveal p-4 sm:p-5">
          <div className="flex items-start gap-3">
            <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-[var(--app-primary-soft)] text-[var(--app-primary)]">
              <BriefcaseBusiness className="size-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-[var(--app-heading)]">
                {uiText.dashboard.permissions.title}
              </h2>
              <p className="mt-2 text-xs leading-6 text-[var(--app-text-secondary)] sm:text-sm sm:leading-7">
                {uiText.dashboard.permissions.description}
              </p>
            </div>
          </div>
        </SurfaceCard>
      ) : (
        <>
          {summaryQuery.isPending ? (
            <DashboardSkeleton />
          ) : summaryQuery.isError && !summary ? (
            <ErrorState
              title={errors.summaryTitle}
              description={getApiErrorMessage(
                summaryQuery.error,
                errors.summaryFallback
              )}
              retryLabel={errors.retry}
              onRetry={() => void summaryQuery.refetch()}
            />
          ) : summary ? (
            <>
              <DashboardTodayStrip
                summary={summary}
                canViewTasks={canViewTasks}
                canViewMeetings={canViewMeetings}
              />

              <DashboardKpiGrid
                summary={summary}
                periodLabel={periodLabel}
                comparisonRange={
                  comparisonRange === text.emptyValue
                    ? undefined
                    : comparisonRange
                }
                canViewFinancials={canViewFinancials}
                canViewOpportunities={canViewOpportunities}
              />

              <section
                aria-label="تحلیل روند و ترکیب سبد"
                className="grid min-w-0 gap-4 xl:grid-cols-[minmax(0,1.7fr)_minmax(300px,0.8fr)]"
              >
                <OpportunityTrendChart
                  data={summary.opportunityTrend12m}
                  canViewValues={canViewFinancials}
                  canViewOpportunities={canViewOpportunities}
                />
                <OpportunityStatusDonut
                  portfolio={summary.portfolio}
                  canViewValues={canViewFinancials}
                  canViewOpportunities={canViewOpportunities}
                />
              </section>
            </>
          ) : null}

          <div
            className={`grid min-w-0 gap-4 ${
              summary || summaryQuery.isPending ? "xl:grid-cols-2" : ""
            }`}
          >
            {summary ? (
              <AttentionPanel
                summary={summary}
                canViewFinancials={canViewFinancials}
                canViewOpportunities={canViewOpportunities}
                canViewTasks={canViewTasks}
                canViewMeetings={canViewMeetings}
                ownershipScope={filters.ownershipScope}
              />
            ) : summaryQuery.isPending ? (
              <SurfaceCard
                className="min-h-64 animate-pulse bg-[var(--secondary)]/55 motion-reduce:animate-none"
                aria-hidden="true"
              />
            ) : null}

            <LatestActivitiesPanel
              query={activitiesQuery}
              canViewActivities={canViewActivities}
              canViewCompanies={canViewCompanies}
              canViewOpportunities={canViewOpportunities}
            />
          </div>

          {summary && canViewFinancials && canViewOpportunities ? (
            <IndustrySalesCard
              summary={summary}
              ownershipScope={filters.ownershipScope}
              enabled
            />
          ) : null}
        </>
      )}

      {canViewOperationsWorkspace ? <OperationsWorkspace /> : null}
    </div>
  )
}
