import { Building2 } from "lucide-react"

import { EmptyState } from "@/components/shared/EmptyState"
import { ErrorState } from "@/components/shared/ErrorState"
import { SurfaceCard } from "@/components/shared/SurfaceCard"
import { uiText } from "@/config/uiText"

import { useIndustrySales } from "../hooks/useIndustrySales"
import type {
  DashboardOwnershipScope,
  DashboardSummary,
} from "../types/dashboard.types"
import { groupIndustrySalesForChart } from "../utils/dashboardModel"
import {
  formatCount,
  formatIrrBillions,
  formatIrrExact,
  formatPercent,
} from "../utils/dashboardFormatters"

const text = uiText.dashboard.redesign.industry

export function IndustrySalesCard({
  summary,
  ownershipScope,
  enabled,
}: {
  summary: DashboardSummary
  ownershipScope: DashboardOwnershipScope
  enabled: boolean
}) {
  const query = useIndustrySales({
    enabled,
    startDate: summary.period.startDate,
    endDate: summary.period.endDate,
    ownershipScope,
  })

  if (!enabled) return null

  const segments = query.data
    ? groupIndustrySalesForChart(query.data)
    : []

  return (
    <SurfaceCard className="dashboard-reveal min-w-0 overflow-hidden p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 text-base font-bold text-[var(--app-heading)]">
            <span className="grid size-8 shrink-0 place-items-center rounded-[10px] bg-[var(--app-primary-soft)] text-[var(--app-primary)]">
              <Building2 className="size-4" aria-hidden="true" />
            </span>
            {text.title}
          </h2>
          <p className="mt-1 text-xs leading-6 text-[var(--app-text-secondary)]">
            {text.description}
          </p>
        </div>
        {query.data && segments.length ? (
          <div className="text-end text-[11px] text-[var(--app-text-secondary)]">
            <span className="block">
              {text.total}:{" "}
              <strong
                className="font-bold text-[var(--app-heading)] tabular-nums"
                title={formatIrrExact(query.data.totalValueIrr)}
              >
                {formatIrrBillions(query.data.totalValueIrr)}
              </strong>
            </span>
            <span className="mt-0.5 block tabular-nums">
              {formatCount(query.data.totalCount)} {text.wonCount}
            </span>
          </div>
        ) : null}
      </div>

      {query.isLoading ? (
        <div
          role="status"
          aria-live="polite"
          className="mt-4 grid gap-3"
        >
          <span className="sr-only">{text.loading}</span>
          <div
            className="h-3 w-full animate-pulse rounded-full bg-[var(--secondary)]/60 motion-reduce:animate-none"
            aria-hidden="true"
          />
          <div className="grid gap-2 sm:grid-cols-2">
            {Array.from({ length: 4 }).map((_, index) => (
              <div
                key={index}
                className="h-14 animate-pulse rounded-xl bg-[var(--secondary)]/55 motion-reduce:animate-none"
                aria-hidden="true"
              />
            ))}
          </div>
        </div>
      ) : query.isError ? (
        <div className="mt-4">
          <ErrorState
            title={text.errorTitle}
            description={text.errorDescription}
            retryLabel={uiText.dashboard.errors.retry}
            onRetry={() => void query.refetch()}
          />
        </div>
      ) : !segments.length ? (
        <div className="mt-4">
          <EmptyState
            icon={Building2}
            title={text.emptyTitle}
            description={text.emptyDescription}
          />
        </div>
      ) : (
        <>
          <div
            className="mt-4 flex h-3 w-full overflow-hidden rounded-full bg-[var(--app-background)]"
            aria-hidden="true"
          >
            {segments.map((segment) => (
              <span
                key={segment.key}
                className="h-full first:rounded-s-full last:rounded-e-full"
                style={{
                  width: `${Math.max(segment.percentage, 0)}%`,
                  backgroundColor: segment.colorVar,
                }}
              />
            ))}
          </div>

          <ul
            aria-label={text.ariaLabel}
            className="mt-4 grid gap-2 sm:grid-cols-2"
          >
            {segments.map((segment) => (
              <li
                key={segment.key}
                className="flex min-w-0 items-center justify-between gap-3 rounded-xl border border-[var(--app-divider)] bg-[var(--app-background)]/45 px-3 py-2 text-xs"
              >
                <span className="flex min-w-0 items-center gap-2">
                  <span
                    className="size-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: segment.colorVar }}
                    aria-hidden="true"
                  />
                  <span className="min-w-0">
                    <strong
                      className="block truncate font-semibold text-[var(--app-heading)]"
                      title={segment.label}
                    >
                      {segment.label}
                    </strong>
                    <span className="block text-[10px] text-[var(--app-text-secondary)]">
                      {formatCount(segment.count)} {text.wonCount}
                    </span>
                  </span>
                </span>
                <span className="shrink-0 text-end tabular-nums">
                  <strong
                    className="block text-[11px] font-semibold text-[var(--app-heading)]"
                    title={formatIrrExact(segment.valueIrr)}
                  >
                    {formatIrrBillions(segment.valueIrr)}
                  </strong>
                  <span className="block text-[10px] text-[var(--app-text-secondary)]">
                    {formatPercent(segment.percentage)}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </SurfaceCard>
  )
}
