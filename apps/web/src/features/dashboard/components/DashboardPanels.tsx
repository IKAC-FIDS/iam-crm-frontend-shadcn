import type { LucideIcon } from "lucide-react"
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  BriefcaseBusiness,
  Building2,
  CalendarClock,
  CheckSquare2,
  CircleUserRound,
  Clock3,
  Database,
  UserRound,
} from "lucide-react"
import { useState } from "react"
import { Link } from "react-router-dom"

import { Button } from "@workspace/ui/components/button"

import { EmptyState } from "@/components/shared/EmptyState"
import { ErrorState } from "@/components/shared/ErrorState"
import { SurfaceCard } from "@/components/shared/SurfaceCard"
import { uiText } from "@/config/uiText"
import {
  getActivityTypeLabel,
  localizeStageChangeText,
} from "@/features/activities/utils/activityDisplay"

import { toApiDate } from "@/lib/date/jalali"

import type {
  DashboardLatestActivity,
  DashboardOwnershipScope,
  DashboardSummary,
} from "../types/dashboard.types"
import {
  buildAttentionQueue,
  buildSalesChannelSegments,
  formatActivityRelativeTime,
  formatOverdueDuration,
  getAttentionTotals,
  groupActivitiesByDay,
  priorityLabel,
  type AttentionQueueItem,
} from "../utils/dashboardModel"
import {
  formatCount,
  formatIrrBillions,
  formatIrrExact,
  formatNumberFa,
  formatPercent,
  formatPersianDateTime,
  formatPlainDecimal,
  parseFiniteNumber,
  parseNonNegativeCount,
} from "../utils/dashboardFormatters"

const text = uiText.dashboard.redesign
const emptyText = text.emptyValue

const kindTone: Record<AttentionQueueItem["kind"], string> = {
  opportunity:
    "bg-[var(--warning-light)] text-[var(--warning-foreground)] border-[var(--warning)]/25",
  task: "bg-[var(--destructive-soft)] text-[var(--destructive-foreground)] border-[var(--destructive)]/20",
  meeting:
    "bg-[var(--app-primary-soft)] text-[var(--app-primary)] border-[var(--app-primary)]/20",
}

const kindIcon: Record<AttentionQueueItem["kind"], LucideIcon> = {
  opportunity: BriefcaseBusiness,
  task: CheckSquare2,
  meeting: CalendarClock,
}

type AttentionTab = "all" | AttentionQueueItem["kind"]

function AttentionRow({
  item,
  canViewFinancials,
  now,
}: {
  item: AttentionQueueItem
  canViewFinancials: boolean
  now: Date
}) {
  const attentionText = text.attention
  const Icon = kindIcon[item.kind]
  const overdueLabel = formatOverdueDuration(item.overdueSince, now)
  const exactSince = formatPersianDateTime(item.overdueSince)
  const details: Array<{ label: string; value: string; title?: string }> = []

  if (item.kind === "opportunity") {
    if (canViewFinancials) {
      details.push({
        label: attentionText.amount,
        value: formatIrrBillions(item.item.estimatedValue),
        title: formatIrrExact(item.item.estimatedValue),
      })
    }
    details.push(
      {
        label: attentionText.probability,
        value: formatPercent(item.item.probability),
      },
      {
        label: attentionText.stage,
        value: item.item.stage?.label?.trim() || emptyText,
      },
      {
        label: attentionText.owner,
        value: item.item.owner?.fullName?.trim() || attentionText.noOwner,
      }
    )
  } else if (item.kind === "task") {
    details.push(
      {
        label: attentionText.dueAt,
        value: formatPersianDateTime(item.item.dueAt),
      },
      {
        label: attentionText.priority,
        value: priorityLabel(item.item.priority),
      },
      {
        label: attentionText.assignee,
        value:
          item.item.assignedTo?.fullName?.trim() || attentionText.noOwner,
      }
    )
  } else {
    details.push(
      {
        label: attentionText.endAt,
        value: formatPersianDateTime(item.item.endAt),
      },
      {
        label: attentionText.organizer,
        value: item.item.organizer?.fullName?.trim() || attentionText.noOwner,
      }
    )
  }

  const content = (
    <>
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <span
          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${kindTone[item.kind]}`}
        >
          <Icon className="size-3" aria-hidden="true" />
          {attentionText.types[item.kind]}
        </span>
        <span
          title={exactSince !== emptyText ? exactSince : undefined}
          className="inline-flex items-center gap-1 rounded-full bg-[var(--app-background)] px-2 py-0.5 text-[10px] font-semibold text-[var(--app-text-secondary)] tabular-nums"
        >
          <Clock3 className="size-3" aria-hidden="true" />
          {overdueLabel}
        </span>
      </div>

      <div className="mt-1.5 min-w-0">
        <p
          className="truncate text-xs font-bold text-[var(--app-heading)]"
          title={item.title || attentionText.types[item.kind]}
        >
          {item.title || attentionText.types[item.kind]}
        </p>
        <p className="mt-0.5 flex items-center gap-1 truncate text-[11px] text-[var(--app-text-secondary)]">
          <Building2 className="size-3 shrink-0" aria-hidden="true" />
          <span className="truncate">{item.companyName}</span>
        </p>
      </div>

      <dl className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px]">
        {details.map((detail) => (
          <div
            key={detail.label}
            className="inline-flex min-w-0 items-baseline gap-1"
          >
            <dt className="shrink-0 text-[var(--app-text-secondary)]">
              {detail.label}:
            </dt>
            <dd
              title={detail.title ?? detail.value}
              className="truncate font-semibold text-[var(--app-heading)] tabular-nums"
            >
              {detail.value || emptyText}
            </dd>
          </div>
        ))}
      </dl>
    </>
  )

  const rowClass =
    "relative block min-w-0 rounded-xl border border-[var(--app-divider)] bg-[var(--app-background)]/45 p-3 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--app-focus)]"

  return (
    <li>
      {item.route ? (
        <Link
          to={item.route}
          className={`${rowClass} group hover:border-[var(--app-primary)]/35 hover:bg-[var(--app-surface)]`}
        >
          {content}
          <ArrowLeft
            className="absolute end-3 top-3 size-3.5 text-[var(--app-text-secondary)] transition-transform group-hover:-translate-x-0.5"
            aria-hidden="true"
          />
        </Link>
      ) : (
        <div className={rowClass}>{content}</div>
      )}
    </li>
  )
}

export function AttentionPanel({
  summary,
  canViewFinancials,
  canViewOpportunities,
  canViewTasks,
  canViewMeetings,
  ownershipScope,
  now,
}: {
  summary: DashboardSummary
  canViewFinancials: boolean
  canViewOpportunities: boolean
  canViewTasks: boolean
  canViewMeetings: boolean
  ownershipScope?: DashboardOwnershipScope
  now?: Date
}) {
  const attentionText = text.attention
  const ATTENTION_PAGE_SIZE = 5
  const [tab, setTab] = useState<AttentionTab>("all")
  const [page, setPage] = useState(1)
  const reference = now ?? new Date()
  const queue = buildAttentionQueue(summary, {
    canViewOpportunities,
    canViewTasks,
    canViewMeetings,
    now: reference,
  })
  const totals = getAttentionTotals(summary)
  const allTotal = totals.opportunity + totals.task + totals.meeting
  const tabs: Array<{ key: AttentionTab; label: string; count: number }> = [
    { key: "all", label: attentionText.tabs.all, count: allTotal },
    {
      key: "opportunity",
      label: attentionText.tabs.opportunity,
      count: totals.opportunity,
    },
    { key: "task", label: attentionText.tabs.task, count: totals.task },
    {
      key: "meeting",
      label: attentionText.tabs.meeting,
      count: totals.meeting,
    },
  ]
  const filtered =
    tab === "all" ? queue : queue.filter((item) => item.kind === tab)
  const pageCount = Math.max(
    1,
    Math.ceil(filtered.length / ATTENTION_PAGE_SIZE)
  )
  const currentPage = Math.min(page, pageCount)
  const startIndex = (currentPage - 1) * ATTENTION_PAGE_SIZE
  const displayed = filtered.slice(
    startIndex,
    startIndex + ATTENTION_PAGE_SIZE
  )
  const totalForTab =
    tab === "all"
      ? allTotal
      : totals[tab as AttentionQueueItem["kind"]]
  const rangeStart = startIndex + 1
  const rangeEnd = Math.min(
    startIndex + ATTENTION_PAGE_SIZE,
    filtered.length
  )
  const today = toApiDate(reference)
  const opportunityParams = new URLSearchParams({ view: "list" })
  if (today) opportunityParams.set("expectedCloseTo", today)
  if (ownershipScope) opportunityParams.set("ownershipScope", ownershipScope)
  const viewAllLinks = [
    canViewOpportunities
      ? {
          key: "opportunity",
          label: attentionText.tabs.opportunity,
          to: `/opportunities?${opportunityParams.toString()}`,
        }
      : null,
    canViewTasks
      ? {
          key: "task",
          label: attentionText.tabs.task,
          to: "/tasks?dueState=overdue",
        }
      : null,
    canViewMeetings
      ? {
          key: "meeting",
          label: attentionText.tabs.meeting,
          to: "/meetings?quick=past&status=SCHEDULED",
        }
      : null,
  ].filter((item): item is NonNullable<typeof item> => item !== null)
  const notice =
    currentPage === 1
      ? `${attentionText.topFive} ${attentionText.ofLabel} ${formatCount(totalForTab)} ${attentionText.countSuffix}`
      : `${attentionText.showing} ${formatCount(rangeStart)} ${attentionText.toLabel} ${formatCount(rangeEnd)} ${attentionText.ofLabel} ${formatCount(totalForTab)} ${attentionText.countSuffix}`

  return (
    <SurfaceCard className="dashboard-reveal min-w-0 overflow-hidden p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 text-base font-bold text-[var(--app-heading)]">
            <span className="grid size-8 shrink-0 place-items-center rounded-[10px] bg-[var(--warning-light)] text-[var(--warning-foreground)]">
              <AlertTriangle className="size-4" aria-hidden="true" />
            </span>
            {attentionText.title}
          </h2>
          <p className="mt-1 text-xs leading-6 text-[var(--app-text-secondary)]">
            {attentionText.description}
          </p>
        </div>

        <div
          role="group"
          aria-label={attentionText.title}
          className="flex max-w-full flex-wrap items-center gap-1 rounded-xl border border-[var(--app-divider)] bg-[var(--app-background)] p-1"
        >
          {tabs.map((item) => {
            const selected = tab === item.key
            return (
              <Button
                key={item.key}
                type="button"
                variant="ghost"
                aria-pressed={selected}
                onClick={() => {
                  setTab(item.key)
                  setPage(1)
                }}
                className={`inline-flex h-7 items-center gap-1.5 rounded-lg px-2.5 text-[11px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--app-focus)] ${
                  selected
                    ? "bg-[var(--app-surface)] text-[var(--app-primary)] shadow-[var(--app-shadow-card)] hover:bg-[var(--app-surface)]"
                    : "text-[var(--app-text-secondary)] hover:bg-[var(--app-background)] hover:text-[var(--app-heading)]"
                }`}
              >
                <span>{item.label}</span>
                <span className="rounded-full bg-[var(--app-background)] px-1.5 text-[10px] font-semibold text-[var(--app-text-secondary)] tabular-nums">
                  {formatCount(item.count)}
                </span>
              </Button>
            )
          })}
        </div>
      </div>

      {displayed.length ? (
        <>
          <ul
            aria-label={attentionText.title}
            className="mt-3 grid gap-2"
          >
            {displayed.map((item) => (
              <AttentionRow
                key={item.key}
                item={item}
                canViewFinancials={canViewFinancials}
                now={reference}
              />
            ))}
          </ul>
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-t border-[var(--app-divider)] pt-2.5">
            <p className="text-[11px] font-medium text-[var(--app-text-secondary)] tabular-nums">
              {notice}
            </p>
            {pageCount > 1 ? (
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  variant="outline"
                  className="h-7 rounded-lg px-2 text-[11px]"
                  disabled={currentPage <= 1}
                  aria-label={attentionText.previousPage}
                  onClick={() => setPage((value) => Math.max(1, value - 1))}
                >
                  {attentionText.previousPage}
                </Button>
                <span className="px-1 text-[11px] font-medium text-[var(--app-text-secondary)] tabular-nums">
                  {attentionText.pageLabel} {formatCount(currentPage)}{" "}
                  {attentionText.ofLabel} {formatCount(pageCount)}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  className="h-7 rounded-lg px-2 text-[11px]"
                  disabled={currentPage >= pageCount}
                  aria-label={attentionText.nextPage}
                  onClick={() =>
                    setPage((value) => Math.min(pageCount, value + 1))
                  }
                >
                  {attentionText.nextPage}
                </Button>
              </div>
            ) : null}
          </div>
          {viewAllLinks.length ? (
            <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px]">
              <span className="text-[var(--app-text-secondary)]">
                {attentionText.viewAll}
              </span>
              {viewAllLinks.map((item) => (
                <Link
                  key={item.key}
                  to={item.to}
                  className="font-semibold text-[var(--app-primary)] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--app-focus)]"
                >
                  {item.label}
                </Link>
              ))}
            </div>
          ) : null}
        </>
      ) : (
        <div className="mt-4">
          <EmptyState
            icon={CheckSquare2}
            title={
              queue.length ? attentionText.emptyFiltered : attentionText.empty
            }
            description={
              queue.length ? undefined : attentionText.emptyDescription
            }
          />
        </div>
      )}
    </SurfaceCard>
  )
}

function activityTypeLabel(item: DashboardLatestActivity) {
  const explicit = item.typeLabel?.trim()
  if (explicit) return explicit
  if (item.type?.trim()) {
    const mapped = getActivityTypeLabel(item.type)
    if (mapped && mapped !== emptyText) return mapped
  }
  return text.activities.typeFallback
}

function activityTitle(item: DashboardLatestActivity, typeLabel: string) {
  const raw = item.title?.trim()
  if (!raw) return typeLabel
  return item.type === "STAGE_CHANGE"
    ? localizeStageChangeText(raw) || raw
    : raw
}

export interface ActivitiesQueryState {
  data?: DashboardLatestActivity[]
  isPending?: boolean
  isFetching?: boolean
  isError?: boolean
  refetch?: () => unknown
}

export function LatestActivitiesPanel({
  query,
  canViewActivities,
  canViewCompanies,
  canViewOpportunities,
  now,
}: {
  query: ActivitiesQueryState
  canViewActivities: boolean
  canViewCompanies: boolean
  canViewOpportunities: boolean
  now?: Date
}) {
  const activitiesText = text.activities
  const reference = now ?? new Date()
  const groups = groupActivitiesByDay(query.data ?? [], {
    now: reference,
    limit: 6,
  })

  const header = (
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div className="min-w-0">
        <h2 className="flex items-center gap-2 text-base font-bold text-[var(--app-heading)]">
          <span className="grid size-8 shrink-0 place-items-center rounded-[10px] bg-[var(--app-primary-soft)] text-[var(--app-primary)]">
            <Activity className="size-4" aria-hidden="true" />
          </span>
          {activitiesText.title}
        </h2>
        <p className="mt-1 text-xs leading-6 text-[var(--app-text-secondary)]">
          {activitiesText.description}
        </p>
      </div>
      {canViewActivities ? (
        <Link
          to="/activities"
          className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-[var(--app-primary)] hover:bg-[var(--app-primary-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--app-focus)]"
        >
          {activitiesText.viewAll}
          <ArrowLeft className="size-3.5" aria-hidden="true" />
        </Link>
      ) : null}
    </div>
  )

  if (!canViewActivities) {
    return (
      <SurfaceCard className="dashboard-reveal min-w-0 overflow-hidden p-4 sm:p-5">
        {header}
        <div className="mt-4">
          <EmptyState
            icon={Activity}
            title={activitiesText.restrictedTitle}
            description={activitiesText.restrictedDescription}
          />
        </div>
      </SurfaceCard>
    )
  }

  return (
    <SurfaceCard
      className="dashboard-reveal min-w-0 overflow-hidden p-4 sm:p-5"
      aria-busy={query.isFetching || undefined}
    >
      {header}

      {query.isPending && !query.data ? (
        <div
          role="status"
          aria-live="polite"
          className="mt-4 grid gap-2.5"
        >
          <span className="sr-only">{activitiesText.loading}</span>
          {Array.from({ length: 4 }).map((_, index) => (
            <div
              key={index}
              className="h-16 animate-pulse rounded-xl bg-[var(--secondary)]/60 motion-reduce:animate-none"
              aria-hidden="true"
            />
          ))}
        </div>
      ) : query.isError ? (
        <div className="mt-4">
          <ErrorState
            title={activitiesText.errorTitle}
            description={activitiesText.errorDescription}
            retryLabel={
              query.refetch ? activitiesText.retry : undefined
            }
            onRetry={
              query.refetch
                ? () => {
                    void query.refetch?.()
                  }
                : undefined
            }
          />
        </div>
      ) : groups.length ? (
        <div className="mt-3 grid gap-3">
          {groups.map((group) => (
            <section key={group.key} aria-label={group.label}>
              <h3 className="text-[11px] font-bold text-[var(--app-text-secondary)]">
                {group.label}
              </h3>
              <ul className="mt-1 divide-y divide-[var(--app-divider)]">
                {group.items.map((item) => {
                  const typeLabel = activityTypeLabel(item)
                  const title = activityTitle(item, typeLabel)
                  const companyName =
                    item.company?.brandName?.trim() ||
                    item.company?.legalName?.trim()
                  const description = item.description?.trim()
                  const relative = formatActivityRelativeTime(
                    item.activityDate,
                    reference
                  )
                  const exactTime = formatPersianDateTime(item.activityDate)
                  return (
                    <li
                      key={item.id}
                      className="grid grid-cols-[auto_minmax(0,1fr)] gap-2.5 py-2.5 first:pt-1 last:pb-0"
                    >
                      <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg bg-[var(--app-primary-soft)] text-[var(--app-primary)]">
                        <Activity className="size-3.5" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <span className="inline-flex min-w-0 flex-wrap items-center gap-1.5">
                            <span className="rounded-full bg-[var(--app-background)] px-2 py-0.5 text-[10px] font-semibold text-[var(--app-text-secondary)]">
                              {typeLabel}
                            </span>
                            <strong
                              className="line-clamp-1 text-xs font-bold text-[var(--app-heading)]"
                              title={title}
                            >
                              {title}
                            </strong>
                          </span>
                          <time
                            dateTime={item.activityDate}
                            title={exactTime !== emptyText ? exactTime : undefined}
                            className="shrink-0 text-[10px] font-medium text-[var(--app-text-secondary)] tabular-nums"
                          >
                            {relative}
                          </time>
                        </div>

                        {description ? (
                          <p
                            className="mt-1 line-clamp-2 text-[11px] leading-5 text-[var(--app-text-secondary)]"
                            title={description}
                          >
                            {description}
                          </p>
                        ) : null}

                        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[var(--app-text-secondary)]">
                          {companyName ? (
                            <span className="inline-flex min-w-0 items-center gap-1">
                              <Building2
                                className="size-3 shrink-0"
                                aria-hidden="true"
                              />
                              {item.company?.id && canViewCompanies ? (
                                <Link
                                  to={`/companies/${item.company.id}`}
                                  className="truncate hover:text-[var(--app-primary)] hover:underline"
                                >
                                  {companyName}
                                </Link>
                              ) : (
                                <span className="truncate">{companyName}</span>
                              )}
                            </span>
                          ) : null}

                          {item.person?.fullName ? (
                            <span className="inline-flex items-center gap-1">
                              <UserRound
                                className="size-3 shrink-0"
                                aria-hidden="true"
                              />
                              <span className="max-w-32 truncate">
                                {item.person.fullName}
                              </span>
                            </span>
                          ) : null}

                          {item.opportunity?.title ? (
                            <span className="inline-flex min-w-0 items-center gap-1">
                              <BriefcaseBusiness
                                className="size-3 shrink-0"
                                aria-hidden="true"
                              />
                              {item.opportunity.id && canViewOpportunities ? (
                                <Link
                                  to={`/opportunities/${item.opportunity.id}`}
                                  className="truncate hover:text-[var(--app-primary)] hover:underline"
                                >
                                  {item.opportunity.title}
                                </Link>
                              ) : (
                                <span className="truncate">
                                  {item.opportunity.title}
                                </span>
                              )}
                            </span>
                          ) : null}

                          {item.createdBy?.fullName ? (
                            <span className="inline-flex items-center gap-1">
                              <CircleUserRound
                                className="size-3 shrink-0"
                                aria-hidden="true"
                              />
                              <span className="max-w-36 truncate">
                                {activitiesText.creatorPrefix}:{" "}
                                {item.createdBy.fullName}
                              </span>
                            </span>
                          ) : null}
                        </div>
                      </div>
                    </li>
                  )
                })}
              </ul>
            </section>
          ))}
        </div>
      ) : (
        <div className="mt-4">
          <EmptyState
            icon={Activity}
            title={activitiesText.empty}
            description={activitiesText.emptyDescription}
          />
        </div>
      )}
    </SurfaceCard>
  )
}

export function DataQualityCard({
  summary,
  canViewReports = true,
}: {
  summary: DashboardSummary
  canViewReports?: boolean
}) {
  const quality = summary.dataQuality
  if (!quality) return null
  const qualityText = text.quality
  const score = parseFiniteNumber(quality.overallScore)
  const scoreLabel =
    score === null
      ? emptyText
      : `${formatNumberFa(score)} ${qualityText.scoreSuffix}`
  const critical = parseNonNegativeCount(quality.criticalIssueCount)
  const high = parseNonNegativeCount(quality.highIssueCount)
  const occurrences = parseNonNegativeCount(quality.totalIssueOccurrences)
  const missingValue = parseNonNegativeCount(
    quality.missingValueCount ??
      summary.current.activeOpportunities.missingValueCount
  )
  const missingProbability = parseNonNegativeCount(
    quality.missingProbabilityCount ??
      summary.current.activeOpportunities.missingProbabilityCount
  )
  const missingCloseDate = parseNonNegativeCount(
    quality.missingCloseDateCount ?? summary.forecast.withoutCloseDateCount
  )
  const catalog = summary.catalog
  const staleUsd = parseNonNegativeCount(
    catalog?.staleUsdProductCount ?? quality.staleUsdProductCount
  )
  const rateValue = catalog
    ? catalog.currentExchangeRate
    : quality.currentExchangeRate
  const rateValidFrom = catalog
    ? catalog.currentExchangeRateValidFrom
    : quality.currentExchangeRateValidFrom
  const rate = parseFiniteNumber(rateValue)
  const rateText =
    rate === null
      ? qualityText.rateUnavailable
      : `${formatPlainDecimal(rateValue)} ${text.units.rial}`
  const issues = [
    {
      label: qualityText.critical,
      value: critical,
      tone:
        critical > 0
          ? "border-[var(--destructive)]/25 bg-[var(--destructive-soft)]/60 text-[var(--destructive-foreground)]"
          : "border-[var(--app-divider)] bg-[var(--app-background)]/45 text-[var(--app-heading)]",
    },
    {
      label: qualityText.high,
      value: high,
      tone:
        high > 0
          ? "border-[var(--warning)]/30 bg-[var(--warning-light)]/70 text-[var(--warning-foreground)]"
          : "border-[var(--app-divider)] bg-[var(--app-background)]/45 text-[var(--app-heading)]",
    },
    {
      label: qualityText.occurrences,
      value: occurrences,
      tone:
        "border-[var(--app-divider)] bg-[var(--app-background)]/45 text-[var(--app-heading)]",
    },
  ]
  const missingItems = [
    { label: qualityText.missingValue, value: missingValue },
    { label: qualityText.missingProbability, value: missingProbability },
    { label: qualityText.withoutCloseDate, value: missingCloseDate },
  ]

  return (
    <SurfaceCard className="dashboard-reveal min-w-0 overflow-hidden p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 text-base font-bold text-[var(--app-heading)]">
            <span className="grid size-8 shrink-0 place-items-center rounded-[10px] bg-[var(--app-primary-soft)] text-[var(--app-primary)]">
              <Database className="size-4" aria-hidden="true" />
            </span>
            {qualityText.title}
          </h2>
          <p className="mt-1 text-xs leading-6 text-[var(--app-text-secondary)]">
            {qualityText.description}
          </p>
        </div>
        {canViewReports ? (
          <Link
            to="/reports"
            className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-[var(--app-primary)] hover:bg-[var(--app-primary-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--app-focus)]"
          >
            {qualityText.viewReports}
            <ArrowLeft className="size-3.5" aria-hidden="true" />
          </Link>
        ) : null}
      </div>

      <div className="mt-3 grid gap-3">
        <div className="rounded-xl border border-[var(--app-divider)] bg-[var(--app-background)]/45 p-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <span className="text-[11px] font-medium text-[var(--app-text-secondary)]">
              {qualityText.score}
            </span>
            <strong
              className="text-2xl font-extrabold text-[var(--app-heading)] tabular-nums"
              title={qualityText.score}
            >
              {scoreLabel}
            </strong>
          </div>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {issues.map((issue) => (
              <div
                key={issue.label}
                className={`rounded-lg border px-2.5 py-2 text-center ${issue.tone}`}
              >
                <span className="block text-[10px] font-medium opacity-80">
                  {issue.label}
                </span>
                <strong className="mt-0.5 block text-lg font-extrabold tabular-nums">
                  {formatCount(issue.value)}
                </strong>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-[var(--app-divider)] bg-[var(--app-background)]/45 p-3">
          <h3 className="text-[11px] font-bold text-[var(--app-text-secondary)]">
            {qualityText.issuesTitle}
          </h3>
          <dl className="mt-2 grid gap-1.5 text-[11px] sm:grid-cols-3">
            {missingItems.map((item) => (
              <div
                key={item.label}
                className="flex items-center justify-between gap-2 rounded-lg bg-[var(--app-surface)] px-2.5 py-1.5 sm:flex-col sm:items-start"
              >
                <dt className="text-[var(--app-text-secondary)]">
                  {item.label}
                </dt>
                <dd className="font-bold text-[var(--app-heading)] tabular-nums">
                  {formatCount(item.value)}
                </dd>
              </div>
            ))}
          </dl>
        </div>

        {catalog || staleUsd > 0 || rate !== null ? (
          <div className="rounded-xl border border-[var(--app-divider)] bg-[var(--app-background)]/45 p-3">
            <h3 className="text-[11px] font-bold text-[var(--app-text-secondary)]">
              {qualityText.catalogTitle}
            </h3>

            {catalog ? (
              <div className="mt-2 grid grid-cols-3 gap-2 text-[11px]">
                <div className="rounded-lg bg-[var(--app-surface)] px-2.5 py-1.5">
                  <span className="block text-[var(--app-text-secondary)]">
                    {qualityText.activeProducts}
                  </span>
                  <strong className="mt-0.5 block text-sm font-bold text-[var(--app-heading)] tabular-nums">
                    {formatCount(catalog.activeProductCount)}
                  </strong>
                </div>
                <div className="rounded-lg bg-[var(--app-surface)] px-2.5 py-1.5">
                  <span className="block text-[var(--app-text-secondary)]">
                    {qualityText.usdProducts}
                  </span>
                  <strong className="mt-0.5 block text-sm font-bold text-[var(--app-heading)] tabular-nums">
                    {formatCount(catalog.usdProductCount)}
                  </strong>
                </div>
                <div className="rounded-lg bg-[var(--app-surface)] px-2.5 py-1.5">
                  <span className="block text-[var(--app-text-secondary)]">
                    {qualityText.irrProducts}
                  </span>
                  <strong className="mt-0.5 block text-sm font-bold text-[var(--app-heading)] tabular-nums">
                    {formatCount(catalog.irrProductCount)}
                  </strong>
                </div>
              </div>
            ) : null}

            <dl className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px]">
              <div className="inline-flex items-baseline gap-1">
                <dt className="text-[var(--app-text-secondary)]">
                  {qualityText.currentRate}:
                </dt>
                <dd className="font-bold text-[var(--app-heading)] tabular-nums">
                  {rateText}
                </dd>
              </div>
              {rateValidFrom ? (
                <div className="inline-flex items-baseline gap-1">
                  <dt className="text-[var(--app-text-secondary)]">
                    {qualityText.rateValidFrom}:
                  </dt>
                  <dd className="font-semibold text-[var(--app-heading)] tabular-nums">
                    {formatPersianDateTime(rateValidFrom)}
                  </dd>
                </div>
              ) : null}
            </dl>

            {staleUsd > 0 ? (
              <p
                role="status"
                className="mt-2 flex items-start gap-1.5 rounded-lg border border-[var(--warning)]/30 bg-[var(--warning-light)] px-2.5 py-2 text-[11px] font-medium leading-5 text-[var(--warning-foreground)]"
              >
                <AlertTriangle
                  className="mt-0.5 size-3.5 shrink-0"
                  aria-hidden="true"
                />
                <span>
                  <strong className="font-bold tabular-nums">
                    {formatCount(staleUsd)}
                  </strong>{" "}
                  {qualityText.staleUsd}
                </span>
              </p>
            ) : null}
          </div>
        ) : null}
      </div>
    </SurfaceCard>
  )
}

export function SalesChannelsCard({
  summary,
  canViewFinancials,
}: {
  summary: DashboardSummary
  canViewFinancials: boolean
}) {
  if (!canViewFinancials) return null
  const { total, segments } = buildSalesChannelSegments(summary.salesChannels)
  if (!segments.length) return null
  const channelsText = text.channels

  return (
    <SurfaceCard className="dashboard-reveal min-w-0 overflow-hidden p-4 sm:p-5">
      <div className="min-w-0">
        <h2 className="flex items-center gap-2 text-base font-bold text-[var(--app-heading)]">
          <span className="grid size-8 shrink-0 place-items-center rounded-[10px] bg-[var(--app-primary-soft)] text-[var(--app-primary)]">
            <BriefcaseBusiness className="size-4" aria-hidden="true" />
          </span>
          {channelsText.title}
        </h2>
        <p className="mt-1 text-xs leading-6 text-[var(--app-text-secondary)]">
          {channelsText.description}
        </p>
      </div>

      <ul className="mt-3 grid gap-2.5">
        {segments.map((segment) => (
          <li
            key={segment.key}
            className="rounded-xl border border-[var(--app-divider)] bg-[var(--app-background)]/45 p-2.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-2 font-semibold text-[var(--app-heading)]">
                <span
                  className="size-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: segment.colorVar }}
                  aria-hidden="true"
                />
                {segment.label}
              </span>
              <span className="text-[11px] text-[var(--app-text-secondary)] tabular-nums">
                {channelsText.shareLabel}:{" "}
                <strong className="font-semibold text-[var(--app-heading)]">
                  {formatPercent(segment.percentage)}
                </strong>
              </span>
            </div>
            <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
              <div
                className="h-1.5 min-w-24 flex-1 overflow-hidden rounded-full bg-[var(--app-background)]"
                aria-hidden="true"
              >
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${Math.max(0, Math.min(100, segment.percentage))}%`,
                    backgroundColor: segment.colorVar,
                  }}
                />
              </div>
              <strong
                className="text-[11px] font-semibold text-[var(--app-heading)] tabular-nums"
                title={formatIrrExact(segment.valueIrr)}
              >
                {formatIrrBillions(segment.valueIrr)}
              </strong>
            </div>
          </li>
        ))}
      </ul>

      <p className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--app-divider)] pt-2.5 text-[11px] text-[var(--app-text-secondary)]">
        <span>{channelsText.total}</span>
        <strong
          className="font-bold text-[var(--app-heading)] tabular-nums"
          title={formatIrrExact(String(total))}
        >
          {formatIrrBillions(total)}
        </strong>
      </p>
    </SurfaceCard>
  )
}

export function DashboardSkeleton() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="grid gap-4 sm:gap-5"
    >
      <span className="sr-only">{text.loading}</span>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div
            key={index}
            className="h-[74px] animate-pulse rounded-[var(--app-radius-card)] bg-[var(--secondary)]/60 motion-reduce:animate-none"
            aria-hidden="true"
          />
        ))}
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        {Array.from({ length: 3 }).map((_, index) => (
          <div
            key={index}
            className="h-40 animate-pulse rounded-[var(--app-radius-card)] bg-[var(--secondary)]/60 motion-reduce:animate-none"
            aria-hidden="true"
          />
        ))}
      </div>
      <div
        className="h-64 animate-pulse rounded-[var(--app-radius-card)] bg-[var(--secondary)]/55 motion-reduce:animate-none"
        aria-hidden="true"
      />
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.7fr)_minmax(300px,0.8fr)]">
        <div
          className="h-80 animate-pulse rounded-[var(--app-radius-card)] bg-[var(--secondary)]/55 motion-reduce:animate-none"
          aria-hidden="true"
        />
        <div
          className="h-80 animate-pulse rounded-[var(--app-radius-card)] bg-[var(--secondary)]/55 motion-reduce:animate-none"
          aria-hidden="true"
        />
      </div>
    </div>
  )
}
