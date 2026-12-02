import { EntityListPage } from "@/components/shared/EntityListPage"
import { uiText } from "@/config/uiText"
import { DataTableToolbar } from "@/components/shared/DataTableToolbar"
import { useListQueryState, enumParam } from "@/lib/listQuery"
import { useDebouncedValue as useDebounced } from "@/lib/useDebouncedValue"
import { localDayKey, localDayLabel } from "@/lib/date/jalali"
import { QueryContent } from "@/components/shared/QueryContent"
import {
  Activity as ActivityIcon,
  CalendarDays,
  Filter,
  Plus,
  SlidersHorizontal,
} from "lucide-react"
import { useMemo, useState } from "react"
import { useNavigate } from "react-router-dom"

import { EmptyState } from "@/components/shared/EmptyState"
import { ErrorState } from "@/components/shared/ErrorState"
import { PageHero } from "@/components/shared/PageHero"
import { PaginationControls } from "@/components/shared/PaginationControls"
import { SearchableCompanySelect } from "@/features/people/components/SearchableCompanySelect"
import { usePipelineStages } from "@/features/opportunities/hooks/useOpportunities"
import { useAuthStore } from "@/store/authStore"
import { Button } from "@workspace/ui/components/button"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@workspace/ui/components/popover"

import { ActivityEntityCard } from "../components/ActivityEntityCard"
import { ActivityDetailDialog } from "../components/ActivityDetailDialog"
import {
  ActivityPersianDateRangePicker,
  type ActivityPersianDateRange,
} from "../components/ActivityPersianDateRangePicker"
import { ActivityFormDialog } from "../components/ActivityFormDialog"
import { localizeStageChangeText } from "../utils/activityDisplay"
import { ActivityOptionSelect } from "../components/ActivityOptionSelect"
import {
  useActivities,
  useActivityOwnerOptions,
  useActivityPeopleOptions,
  useActivityTypes,
} from "../hooks/useActivities"
import {
  ACTIVITY_TYPE_OPTIONS,
  type Activity,
  type ActivityListQuery,
  type ActivityType,
} from "../types/activity.types"

const selectClass =
  "h-11 w-full rounded-xl border border-input bg-transparent px-3 text-xs outline-none focus:border-[var(--app-primary)]"

function formatDate(value?: string | null) {
  if (!value) return "—"

  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return "—"

  return new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date)
}

function activityTypeLabel(
  type: ActivityType,
  options: readonly { value: string; label: string }[] = ACTIVITY_TYPE_OPTIONS
) {
  return options.find((item) => item.value === type)?.label || type
}

function activityTitle(
  activity: Activity,
  stageItems: Parameters<typeof localizeStageChangeText>[1],
  typeOptions: readonly { value: string; label: string }[]
) {
  if (activity.type === "STAGE_CHANGE") {
    return (
      localizeStageChangeText(activity.title || activity.outcome, stageItems) ||
      activityTypeLabel(activity.type, typeOptions)
    )
  }

  return (
    (activity.title && activity.title !== activity.type
      ? activity.title
      : activity.outcome) || activityTypeLabel(activity.type, typeOptions)
  )
}

function activitySubtitle(
  activity: Activity,
  stageItems: Parameters<typeof localizeStageChangeText>[1]
) {
  return activity.type === "STAGE_CHANGE"
    ? localizeStageChangeText(activity.description || activity.notes, stageItems)
    : activity.description || activity.notes
}

export function ActivitiesPage() {
  const navigate = useNavigate()
  const user = useAuthStore((state) => state.user)
  const permissions = user?.permissions ?? []

  const canView = permissions.includes("activity:view")
  const canViewOrganization = permissions.includes(
    "activity:view-organization"
  )
  const canCreate = permissions.includes("activity:create")
  const canUpdate = permissions.includes("activity:update")
  const typeQuery = useActivityTypes(canView)
  const typeOptions = useMemo(
    () =>
      typeQuery.data
        ? [
            ...typeQuery.data.map((item) => ({
              value: item.code,
              label: item.label,
            })),
            { value: "STAGE_CHANGE", label: "تغییر مرحله" },
          ]
        : [...ACTIVITY_TYPE_OPTIONS],
    [typeQuery.data]
  )

  const { params, page, pageSize, patch, setPage, setPageSize } =
    useListQueryState()
  const search = params.get("search") || ""
  const requestedScope = enumParam(
    params.get("scope"),
    ["all", "mine", "team"],
    "all"
  )
  const scope = canViewOrganization ? requestedScope : "mine"
  const activityType = params.get("activityType") || ""
  const status = enumParam(
    params.get("status"),
    ["", "RECORDED", "COMPLETED"],
    ""
  )
  const companyId = params.get("companyId") || ""
  const personId = params.get("personId") || undefined
  const ownerId = params.get("ownerId") || ""
  const team = params.get("team") || ""
  const [personSearch, setPersonSearch] = useState("")
  const dateRange = useMemo<ActivityPersianDateRange>(() => {
    const date = (key: string) => {
      const value = params.get(key)
      const parsed = value ? new Date(value) : undefined
      return parsed && !Number.isNaN(parsed.getTime()) ? parsed : undefined
    }
    return { from: date("dateFrom"), to: date("dateTo") }
  }, [params])
  const [createOpen, setCreateOpen] = useState(false)
  const [editActivity, setEditActivity] = useState<Activity | null>(null)
  const [detailActivity, setDetailActivity] = useState<Activity | null>(null)

  const debouncedSearch = useDebounced(search, 300)
  const debouncedPersonSearch = useDebounced(personSearch, 300)

  const people = useActivityPeopleOptions(
    companyId,
    debouncedPersonSearch,
    canView
  )
  const person =
    people.data?.find((item) => item.id === personId) ??
    (personId ? { id: personId, label: personId } : undefined)
  const owners = useActivityOwnerOptions(canView && canViewOrganization)

  const ownerOptions = useMemo(
    () =>
      (owners.data || []).map((item) => ({
        id: item.id,
        label: item.label,
        secondary: item.secondary,
      })),
    [owners.data]
  )

  const teams = useMemo(
    () =>
      Array.from(
        new Set(
          (owners.data || [])
            .map((item) => item.team)
            .filter((item): item is string => Boolean(item))
        )
      ).sort((a, b) => a.localeCompare(b, "fa")),
    [owners.data]
  )

  const query = useMemo<ActivityListQuery>(() => {
    const from = dateRange?.from
      ? new Date(
          dateRange.from.getFullYear(),
          dateRange.from.getMonth(),
          dateRange.from.getDate(),
          0,
          0,
          0,
          0
        )
      : undefined

    const to = dateRange?.to
      ? new Date(
          dateRange.to.getFullYear(),
          dateRange.to.getMonth(),
          dateRange.to.getDate(),
          23,
          59,
          59,
          999
        )
      : undefined

    return {
      page,
      limit: pageSize,
      search: debouncedSearch.trim() || undefined,
      activityType: activityType || undefined,
      status: status || undefined,
      companyId: companyId || undefined,
      personId: person?.id,
      ownerId:
        canViewOrganization && scope !== "mine" ? ownerId || undefined : undefined,
      team: canViewOrganization ? team || undefined : undefined,
      mine: scope === "mine" ? true : undefined,
      ownershipScope: scope === "team" ? "team" : "all",
      dateFrom: from?.toISOString(),
      dateTo: to?.toISOString(),
      sortBy: "activityDate",
      sortOrder: "desc",
    }
  }, [
    activityType,
    canViewOrganization,
    companyId,
    dateRange,
    debouncedSearch,
    ownerId,
    page,
    pageSize,
    person?.id,
    scope,
    status,
    team,
  ])

  const activities = useActivities(query, canView && search === debouncedSearch)
  const stages = usePipelineStages(canView)
  const stageItems = useMemo(() => stages.data ?? [], [stages.data])

  const groupedActivities = useMemo(() => {
    const groups = new Map<string, { label: string; items: Activity[] }>()
    for (const item of activities.data?.data ?? []) {
      const raw = item.activityDate || item.occurredAt
      const key = raw ? localDayKey(raw) : "unknown"
      const label = raw ? localDayLabel(raw, uiText.common.relativeDays) : "بدون تاریخ"
      const group = groups.get(key)
      if (group) group.items.push(item)
      else groups.set(key, { label, items: [item] })
    }
    return [...groups.entries()].sort(([left], [right]) => {
      if (left === "unknown") return 1
      if (right === "unknown") return -1
      return right.localeCompare(left)
    })
  }, [activities.data])

  const activeAdvanced = [
    companyId,
    person?.id,
    ...(canViewOrganization ? [ownerId, team] : []),
  ].filter(Boolean).length

  function clearFilters() {
    patch(
      Object.fromEntries(
        [
          "search",
          "scope",
          "activityType",
          "status",
          "companyId",
          "personId",
          "ownerId",
          "team",
          "dateFrom",
          "dateTo",
        ].map((key) => [key, undefined])
      )
    )
    setPersonSearch("")
  }

  if (!canView) {
    return (
      <ErrorState
        title="عدم دسترسی"
        description="شما مجوز مشاهده فعالیت‌ها را ندارید."
      />
    )
  }

  return (
    <EntityListPage className="min-h-0 grid-rows-[auto_auto_auto] overflow-visible lg:h-full lg:grid-rows-[auto_auto_minmax(0,1fr)] lg:overflow-hidden">
      <PageHero
        eyebrow="مرکز تعاملات مشتری"
        icon={ActivityIcon}
        title="فعالیت‌ها"
        description="تماس‌ها، جلسات، ایمیل‌ها، یادداشت‌ها و سایر تعاملات انجام‌شده با مشتریان را در یک نمای متمرکز مشاهده و مدیریت کنید."
        actions={
          canCreate ? (
            <Button
              type="button"
              className="rounded-xl bg-[var(--app-primary)] text-[var(--app-on-primary)] hover:bg-[var(--app-primary-hover)]"
              onClick={() => setCreateOpen(true)}
            >
              <Plus className="size-4" />
              ثبت فعالیت
            </Button>
          ) : null
        }
      />

      <DataTableToolbar
        searchValue={search}
        onSearchChange={(value) => patch({ search: value }, { replace: true })}
        searchPlaceholder="جستجو در نتیجه، یادداشت، شخص یا شرکت"
        hasActiveFilters
        onClearFilters={clearFilters}
        filtersClassName="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3"
        filters={
          <>
            <div className="flex min-w-max rounded-xl border border-[var(--app-divider)] bg-[var(--app-background)] p-1">
              {(canViewOrganization
                ? (["all", "mine", "team"] as const)
                : (["mine"] as const)
              ).map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => {
                    patch({
                      scope: value,
                      ...(value === "mine" ? { ownerId: undefined } : {}),
                    })
                  }}
                  className={[
                    "rounded-lg px-3 py-2 text-xs font-bold transition",
                    scope === value
                      ? "bg-[var(--app-primary)] text-[var(--app-on-primary)] shadow-sm"
                      : "text-[var(--app-text-secondary)] hover:text-[var(--app-primary)]",
                  ].join(" ")}
                >
                  {value === "all"
                    ? "همه"
                    : value === "mine"
                      ? "فعالیت‌های من"
                      : "تیم من"}
                </button>
              ))}
            </div>

            <select
              aria-label="نوع فعالیت"
              className={selectClass}
              value={activityType}
              onChange={(event) => {
                patch({ activityType: event.target.value })
              }}
            >
              <option value="">نوع: همه</option>
              {typeOptions.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>

            <select
              aria-label={uiText.common.filters.status}
              className={selectClass}
              value={status}
              onChange={(event) => {
                patch({ status: event.target.value })
              }}
            >
              <option value="">وضعیت: همه</option>
              <option value="RECORDED">ثبت‌شده</option>
              <option value="COMPLETED">تکمیل‌شده</option>
            </select>

            <ActivityPersianDateRangePicker
              value={dateRange}
              onChange={(value) => {
                patch({
                  dateFrom: value?.from?.toISOString(),
                  dateTo: value?.to?.toISOString(),
                })
              }}
            />

            <Popover>
              <PopoverTrigger
                render={
                  <Button
                    type="button"
                    variant="outline"
                    className="h-11 rounded-xl"
                  />
                }
              >
                <SlidersHorizontal className="size-4" />
                فیلترهای بیشتر
                {activeAdvanced ? (
                  <span className="rounded-full bg-[var(--app-primary-soft)] px-1.5 text-xs text-[var(--app-primary)]">
                    {activeAdvanced.toLocaleString("fa-IR")}
                  </span>
                ) : null}
              </PopoverTrigger>

              <PopoverContent
                align="end"
                className="w-[min(680px,calc(100vw-24px))] rounded-2xl p-4"
                dir="rtl"
              >
                <div className="mb-4 flex items-center gap-2 text-sm font-bold text-[var(--app-heading)]">
                  <Filter className="size-4 text-[var(--app-primary)]" />
                  فیلترهای بیشتر
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <SearchableCompanySelect
                    value={companyId || undefined}
                    onChange={(next) => {
                      patch({
                        companyId: next || undefined,
                        personId: undefined,
                      })
                      setPersonSearch("")
                    }}
                    placeholder="همه شرکت‌ها"
                  />

                  <ActivityOptionSelect
                    value={person?.id}
                    selectedOption={person}
                    options={people.data || []}
                    onChange={(next) => {
                      patch({ personId: next?.id })
                    }}
                    search={personSearch}
                    onSearchChange={setPersonSearch}
                    placeholder="همه اشخاص"
                    loading={people.isLoading}
                  />

                  {canViewOrganization ? <ActivityOptionSelect
                    value={ownerId || undefined}
                    options={ownerOptions}
                    onChange={(next) => {
                      patch({ ownerId: next?.id })
                    }}
                    search=""
                    onSearchChange={() => undefined}
                    placeholder="همه مالکان شرکت"
                    loading={owners.isLoading}
                    searchable={false}
                    disabled={scope === "mine"}
                  /> : null}

                  {canViewOrganization ? <select
                    aria-label={uiText.common.filters.team}
                    className={selectClass}
                    value={team}
                    onChange={(event) => {
                      patch({ team: event.target.value })
                    }}
                  >
                    <option value="">تیم: همه</option>
                    {teams.map((item) => (
                      <option key={item} value={item}>
                        {item}
                      </option>
                    ))}
                  </select> : null}
                </div>
              </PopoverContent>
            </Popover>
          </>
        }
      />

      <QueryContent query={activities} errorTitle="خطا در دریافت فعالیت‌ها">
        {activities.data ? (
          <div className="flex flex-col gap-3 lg:min-h-0 lg:overflow-hidden" aria-busy={activities.isFetching || undefined}>
            {activities.data.data.length ? (
              <div className="rounded-[var(--app-radius-card)] border border-[var(--app-divider)] bg-[var(--app-surface)]/55 p-2 shadow-[var(--app-shadow-card)] lg:min-h-0 lg:flex-1 lg:overflow-hidden">
                <div
                  className="ui-contained-scroll overflow-visible ps-2 pe-1 py-1 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--app-primary)] lg:h-full lg:overflow-y-auto lg:overscroll-contain"
                  aria-label="فهرست فعالیت‌ها"
                  tabIndex={0}
                >
                  <div className="grid gap-7">
                    {groupedActivities.map(([key, group]) => (
                      <section key={key} className="min-w-0">
                        <div className="mb-3 flex items-center gap-3">
                          <h2 className="flex shrink-0 items-center gap-1.5 text-sm font-bold text-[var(--app-heading)]">
                            <CalendarDays aria-hidden="true" className="size-3.5" />
                            {group.label}
                          </h2>
                          <span className="shrink-0 rounded-full bg-[var(--app-primary-soft)] px-2 py-0.5 text-[10px] font-bold text-[var(--app-primary)]">
                            {group.items.length.toLocaleString("fa-IR")}
                          </span>
                          <div className="h-px min-w-0 flex-1 bg-[var(--app-divider)]" />
                        </div>
                        <div className="grid gap-2.5">
                          {group.items.map((item) => {
                            const companyId = item.companyId || item.company?.id
                            return (
                              <ActivityEntityCard
                                key={item.id}
                                activity={item}
                                title={activityTitle(item, stageItems, typeOptions)}
                                subtitle={activitySubtitle(item, stageItems)}
                                typeLabel={activityTypeLabel(item.type, typeOptions)}
                                dateLabel={formatDate(item.activityDate || item.occurredAt)}
                                canUpdate={canUpdate}
                                onView={() => setDetailActivity(item)}
                                onEdit={() => setEditActivity(item)}
                                onViewCompany={() => {
                                  if (companyId) navigate(`/companies/${companyId}`)
                                }}
                              />
                            )
                          })}
                        </div>
                      </section>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <EmptyState
                icon={ActivityIcon}
                title="فعالیتی پیدا نشد"
                description="فعالیتی مطابق فیلترهای انتخاب‌شده وجود ندارد."
              />
            )}

            <div className="shrink-0">
              <PaginationControls
                page={activities.data.meta.page}
                pageCount={activities.data.meta.totalPages}
                pageSize={pageSize}
                total={activities.data.meta.total}
                onPageChange={setPage}
                onPageSizeChange={setPageSize}
                disabled={activities.isFetching || search !== debouncedSearch}
              />
            </div>
          </div>
        ) : null}
      </QueryContent>

      <ActivityDetailDialog
        activity={detailActivity}
        stages={stageItems}
        open={Boolean(detailActivity)}
        onOpenChange={(open) => {
          if (!open) setDetailActivity(null)
        }}
        canUpdate={canUpdate}
        onEdit={() => {
          if (detailActivity) {
            setEditActivity(detailActivity)
          }
        }}
      />

      <ActivityFormDialog open={createOpen} onOpenChange={setCreateOpen} />

      <ActivityFormDialog
        open={Boolean(editActivity)}
        onOpenChange={(open) => {
          if (!open) setEditActivity(null)
        }}
        activity={editActivity}
      />
    </EntityListPage>
  )
}
