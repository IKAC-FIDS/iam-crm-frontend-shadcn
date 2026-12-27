import { BriefcaseBusiness, Building2, Plus, RefreshCcw } from "lucide-react"
import { useState } from "react"
import { useNavigate } from "react-router-dom"

import { Button } from "@workspace/ui/components/button"
import { cn } from "@workspace/ui/lib/utils"

import { ActivityFormDialog } from "@/features/activities/components/ActivityFormDialog"
import { ActivityPersianDateRangePicker } from "@/features/activities/components/ActivityPersianDateRangePicker"
import { SurfaceCard } from "@/components/shared/SurfaceCard"
import { uiText } from "@/config/uiText"
import { fromApiDate, toApiDate } from "@/lib/date/jalali"

import type {
  DashboardOwnershipScope,
  DashboardSummary,
} from "../types/dashboard.types"
import {
  DASHBOARD_QUICK_RANGES,
  buildDashboardInsight,
  formatGeneratedAt,
  getQuickRangeLabel,
  type DashboardFilterState,
  type DashboardQuickRange,
} from "../utils/dashboardModel"

const text = uiText.dashboard.redesign.header
const emptyText = uiText.dashboard.redesign.emptyValue

const segmentButtonClass =
  "h-7 rounded-lg px-2 text-[11px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--app-focus)] disabled:pointer-events-none disabled:opacity-50"

export function DashboardHeader({
  userName,
  summary,
  filters,
  periodLabel,
  canViewFinancials,
  canViewOpportunities,
  canViewCompanies,
  canCreateActivity,
  canRefresh = true,
  insightFallback,
  refreshing,
  refreshStatus,
  onRefresh,
  onRangeChange,
  onCustomRangeChange,
  onScopeChange,
  onActivitySaved,
}: {
  userName?: string
  summary?: DashboardSummary
  filters: DashboardFilterState
  periodLabel: string
  canViewFinancials: boolean
  canViewOpportunities: boolean
  canViewCompanies: boolean
  canCreateActivity: boolean
  canRefresh?: boolean
  insightFallback?: string
  refreshing: boolean
  refreshStatus?: string
  onRefresh: () => void | Promise<void>
  onRangeChange: (range: DashboardQuickRange) => void
  onCustomRangeChange: (
    range: { startDate: string; endDate: string } | null
  ) => void
  onScopeChange: (scope: DashboardOwnershipScope) => void
  onActivitySaved?: () => void | Promise<void>
}) {
  const navigate = useNavigate()
  const [activityOpen, setActivityOpen] = useState(false)

  const insight = summary
    ? buildDashboardInsight(summary, { canViewFinancials })
    : insightFallback ?? uiText.dashboard.errors.summaryFallback
  const generatedAt = summary ? formatGeneratedAt(summary.generatedAt) : emptyText

  const updateCustomRange = (range?: { from?: Date; to?: Date }) => {
    if (range?.from && range.to) {
      const startDate = toApiDate(range.from)
      const endDate = toApiDate(range.to)
      onCustomRangeChange(
        startDate && endDate ? { startDate, endDate } : null
      )
      return
    }
    onCustomRangeChange(null)
  }

  return (
    <SurfaceCard className="dashboard-reveal relative overflow-hidden rounded-[var(--app-radius-card)] p-2.5 sm:p-3">
      <div className="pointer-events-none absolute -end-16 -top-24 size-48 rounded-full bg-[var(--app-primary-soft)]/45 blur-3xl" />
      <div className="relative grid gap-2 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-start">
        <div className="min-w-0">
          <h1 className="text-lg leading-6 font-extrabold tracking-tight text-[var(--app-heading)] sm:text-xl sm:leading-7">
            {text.greeting} {userName || emptyText}
          </h1>
          <p className="mt-0.5 line-clamp-2 max-w-4xl text-[11px] leading-5 text-[var(--app-text-secondary)] sm:text-xs">
            {insight}
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[10px] font-medium text-[var(--app-text-secondary)] sm:text-[11px]">
            <span>
              {text.updatedAt}:{" "}
              <strong className="font-semibold text-[var(--app-heading)] tabular-nums">
                {generatedAt}
              </strong>
            </span>
            <span
              role="status"
              aria-live="polite"
              className={cn(
                "min-h-4",
                refreshing
                  ? "text-[var(--app-primary)]"
                  : "text-[var(--app-text-secondary)]"
              )}
            >
              {refreshing ? text.refreshing : refreshStatus || ""}
            </span>
          </div>
        </div>

        <div className="flex min-w-0 flex-wrap items-center gap-1.5 lg:justify-end">
          <Button
            type="button"
            variant="outline"
            className="h-7 gap-1 rounded-lg px-2 text-[11px]"
            disabled={refreshing || !canRefresh}
            onClick={() => void onRefresh()}
          >
            <RefreshCcw
              className={cn(
                "size-3",
                refreshing && "motion-safe:animate-spin"
              )}
              aria-hidden="true"
            />
            {refreshing ? text.refreshing : text.refresh}
          </Button>

          {canCreateActivity ? (
            <Button
              type="button"
              className="h-7 gap-1 rounded-lg px-2 text-[11px]"
              onClick={() => setActivityOpen(true)}
            >
              <Plus className="size-3" aria-hidden="true" />
              {text.createActivity}
            </Button>
          ) : null}

          {canViewOpportunities ? (
            <Button
              type="button"
              variant="outline"
              className="h-7 gap-1 rounded-lg px-2 text-[11px]"
              onClick={() => navigate("/opportunities")}
            >
              <BriefcaseBusiness className="size-3" aria-hidden="true" />
              {text.opportunities}
            </Button>
          ) : null}

          {canViewCompanies ? (
            <Button
              type="button"
              variant="outline"
              className="h-7 gap-1 rounded-lg px-2 text-[11px]"
              onClick={() => navigate("/companies")}
            >
              <Building2 className="size-3" aria-hidden="true" />
              {text.companies}
            </Button>
          ) : null}
        </div>
      </div>

      <div className="relative mt-1.5 flex flex-wrap items-center gap-x-1.5 gap-y-1 border-t border-[var(--app-divider)] pt-1.5">
        <span className="text-[10px] font-medium text-[var(--app-text-secondary)]">
          {text.periodLabel}:
        </span>
        <div
          role="group"
          aria-label={text.periodLabel}
          className="flex items-center rounded-xl border border-[var(--app-divider)] bg-[var(--app-background)] p-0.5"
        >
          {DASHBOARD_QUICK_RANGES.map((days) => {
            const selected = filters.rangeKey === `${days}`
            return (
              <Button
                key={days}
                type="button"
                variant="ghost"
                aria-pressed={selected}
                onClick={() => onRangeChange(days)}
                className={cn(
                  segmentButtonClass,
                  selected
                    ? "bg-[var(--app-surface)] text-[var(--app-primary)] shadow-[var(--app-shadow-card)]"
                    : "text-[var(--app-text-secondary)] hover:text-[var(--app-heading)]"
                )}
              >
                {getQuickRangeLabel(days)}
              </Button>
            )
          })}
        </div>

        <div className="w-full sm:w-44 [&_button]:h-7 [&_button]:rounded-lg [&_button]:border-[var(--app-divider)] [&_button]:bg-[var(--app-surface)] [&_button]:text-[11px]">
          <ActivityPersianDateRangePicker
            value={{
              from: fromApiDate(filters.startDate),
              to: fromApiDate(filters.endDate),
            }}
            onChange={updateCustomRange}
          />
        </div>

        <span className="ms-0 text-[10px] font-medium text-[var(--app-text-secondary)] sm:ms-1">
          {text.scopeLabel}:
        </span>
        <div
          role="group"
          aria-label={text.scopeLabel}
          className="flex flex-wrap items-center rounded-xl border border-[var(--app-divider)] bg-[var(--app-background)] p-0.5"
        >
          {(
            [
              ["mine", text.scopes.mine],
              ["team", text.scopes.team],
              ["all", text.scopes.all],
              ["unassigned", text.scopes.unassigned],
            ] as const
          ).map(([value, label]) => {
            const selected = filters.ownershipScope === value
            return (
              <Button
                key={value}
                type="button"
                variant="ghost"
                aria-pressed={selected}
                onClick={() => onScopeChange(value)}
                className={cn(
                  segmentButtonClass,
                  selected
                    ? "bg-[var(--app-surface)] text-[var(--app-primary)] shadow-[var(--app-shadow-card)]"
                    : "text-[var(--app-text-secondary)] hover:text-[var(--app-heading)]"
                )}
              >
                {label}
              </Button>
            )
          })}
        </div>
        <span className="sr-only" data-testid="dashboard-period-label">
          {periodLabel}
        </span>
      </div>

      {canCreateActivity ? (
        <ActivityFormDialog
          open={activityOpen}
          onOpenChange={setActivityOpen}
          onSaved={onActivitySaved}
        />
      ) : null}
    </SurfaceCard>
  )
}
