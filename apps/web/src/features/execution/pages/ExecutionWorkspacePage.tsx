import {
  ClipboardList,
  LayoutGrid,
  List,
  Settings2,
} from "lucide-react"
import { useMemo } from "react"
import { useNavigate } from "react-router-dom"

import { DataTableToolbar } from "@/components/shared/DataTableToolbar"
import { EmptyState } from "@/components/shared/EmptyState"
import { EntityListPage } from "@/components/shared/EntityListPage"
import { ErrorState } from "@/components/shared/ErrorState"
import { LoadingState } from "@/components/shared/LoadingState"
import { PageHero } from "@/components/shared/PageHero"
import { PaginationControls } from "@/components/shared/PaginationControls"
import { StatusBadge } from "@/components/shared/StatusBadge"
import { SurfaceCard } from "@/components/shared/SurfaceCard"
import { uiText } from "@/config/uiText"
import { useListQueryState } from "@/lib/listQuery"
import { useDebouncedValue } from "@/lib/useDebouncedValue"
import { useAuthStore } from "@/store/authStore"
import { NativeSelect } from "@workspace/ui/components/native-select"
import { Button } from "@workspace/ui/components/button"

import { ExecutionCaseCard } from "../components/ExecutionCaseCard"
import {
  ExecutionOutcomeBadge,
  ExecutionPermissionNotice,
} from "../components/ExecutionPrimitives"
import {
  useExecutionCases,
  useExecutionPipelines,
} from "../hooks"
import type {
  ExecutionCase,
  ExecutionCaseStatus,
  ExecutionPipeline,
} from "../types"
import {
  EXECUTION_CASE_STATUS_LABELS,
  EXECUTION_CASE_STATUS_OPTIONS,
} from "../utils"

function readFilters(params: URLSearchParams) {
  const rawStatus = params.get("status")
  const status = EXECUTION_CASE_STATUS_OPTIONS.includes(
    rawStatus as ExecutionCaseStatus
  )
    ? (rawStatus as ExecutionCaseStatus)
    : undefined
  return {
    search: params.get("search")?.trim() || undefined,
    pipelineId: params.get("pipelineId") || undefined,
    status,
  }
}

export function ExecutionWorkspacePage() {
  const user = useAuthStore((state) => state.user)
  const permissions = user?.permissions ?? []
  const canView = permissions.includes("execution-case:view")
  const canViewPipelines = permissions.includes("execution-pipeline:view")
  const canManagePipelines =
    canViewPipelines && permissions.includes("execution-pipeline:manage")
  const navigate = useNavigate()
  const { params: searchParams, page, pageSize, patch, setPage, setPageSize } =
    useListQueryState()
  const filters = useMemo(() => readFilters(searchParams), [searchParams])
  const debouncedFilters = useDebouncedValue(filters, 300)
  const requestedView = searchParams.get("view")
  const view = canViewPipelines
    ? requestedView === "list"
      ? "list"
      : "board"
    : "list"

  const pipelinesQuery = useExecutionPipelines(
    { page: 1, limit: 100 },
    canView && canViewPipelines
  )
  const pipelines = pipelinesQuery.data?.data ?? []
  const activePipelines = pipelines.filter((pipeline) => pipeline.isActive)
  const boardPipelineId =
    debouncedFilters.pipelineId ||
    activePipelines[0]?.id ||
    pipelines[0]?.id ||
    ""
  const selectedBoardPipeline = pipelines.find(
    (pipeline) => pipeline.id === boardPipelineId
  )

  const boardQuery = useExecutionCases(
    {
      page: 1,
      limit: 100,
      pipelineId: boardPipelineId || undefined,
      status: debouncedFilters.status,
      search: debouncedFilters.search,
    },
    canView && view === "board" && Boolean(boardPipelineId)
  )
  const listQuery = useExecutionCases(
    {
      page,
      limit: pageSize,
      pipelineId: debouncedFilters.pipelineId,
      status: debouncedFilters.status,
      search: debouncedFilters.search,
    },
    canView && view === "list"
  )
  const activeQuery = view === "board" ? boardQuery : listQuery

  async function refresh() {
    const requests: Array<Promise<unknown>> = []
    if (canViewPipelines) requests.push(pipelinesQuery.refetch())
    if (view === "board" && boardPipelineId) requests.push(boardQuery.refetch())
    if (view === "list") requests.push(listQuery.refetch())
    await Promise.all(requests)
  }

  if (!canView) {
    return (
      <ErrorState
        title="دسترسی محدود"
        description="شما مجوز مشاهده پرونده‌های اجرایی را ندارید."
      />
    )
  }

  const hasActiveFilters = Boolean(
    filters.search || filters.pipelineId || filters.status
  )

  return (
    <EntityListPage>
      <PageHero
        title="فرآیندهای اجرایی"
        description="پیگیری پرونده‌های نصب، راه‌اندازی و خدمات پس از فروش در پایپلاین‌های تیم اجرا"
        accessBadge={{ label: "اجرای پس از فروش", icon: ClipboardList }}
        onRefresh={refresh}
        refreshing={
          activeQuery.isFetching ||
          (canViewPipelines && pipelinesQuery.isFetching)
        }
        secondaryActions={
          canManagePipelines
            ? [
                {
                  id: "manage-pipelines",
                  label: "مدیریت پایپلاین‌ها",
                  icon: Settings2,
                  variant: "outline",
                  onClick: () => navigate("/admin/execution-pipelines"),
                },
              ]
            : []
        }
        viewOptions={
          canViewPipelines
            ? [
                { id: "board", label: "تابلوی مراحل", icon: LayoutGrid },
                { id: "list", label: "فهرست پرونده‌ها", icon: List },
              ]
            : undefined
        }
        activeView={view}
        onViewChange={(next) =>
          patch({ view: next }, { resetPage: false })
        }
        filters={
          <DataTableToolbar
            searchValue={filters.search ?? ""}
            onSearchChange={(search) => patch({ search })}
            searchPlaceholder="جستجو در عنوان پرونده‌ها..."
            hasActiveFilters={hasActiveFilters}
            onClearFilters={() =>
              patch({
                search: undefined,
                pipelineId: undefined,
                status: undefined,
              })
            }
            filters={
              <>
                <div className="min-w-[180px] flex-1">
                  <NativeSelect
                    value={filters.pipelineId ?? ""}
                    disabled={!canViewPipelines || pipelinesQuery.isLoading}
                    onChange={(event) =>
                      patch({ pipelineId: event.target.value || undefined })
                    }
                    aria-label="فیلتر پایپلاین اجرایی"
                  >
                    <option value="">همه پایپلاین‌ها</option>
                    {pipelines.map((pipeline) => (
                      <option key={pipeline.id} value={pipeline.id}>
                        {pipeline.name}
                        {pipeline.isActive ? "" : " (غیرفعال)"}
                      </option>
                    ))}
                  </NativeSelect>
                </div>
                <div className="min-w-[150px] flex-1">
                  <NativeSelect
                    value={filters.status ?? ""}
                    onChange={(event) =>
                      patch({ status: event.target.value || undefined })
                    }
                    aria-label="فیلتر وضعیت پرونده"
                  >
                    <option value="">همه وضعیت‌ها</option>
                    {EXECUTION_CASE_STATUS_OPTIONS.map((status) => (
                      <option key={status} value={status}>
                        {EXECUTION_CASE_STATUS_LABELS[status]}
                      </option>
                    ))}
                  </NativeSelect>
                </div>
              </>
            }
          />
        }
      />

      {view === "board" ? (
        <BoardView
          pipelinesLoading={pipelinesQuery.isLoading}
          pipelinesError={pipelinesQuery.isError}
          onRetryPipelines={() => void pipelinesQuery.refetch()}
          pipelines={pipelines}
          activePipelines={activePipelines}
          selectedPipeline={selectedBoardPipeline}
          boardPipelineId={boardPipelineId}
          onPipelineChange={(pipelineId) => patch({ pipelineId: pipelineId || undefined })}
          query={boardQuery}
          canManagePipelines={canManagePipelines}
          onManagePipelines={() => navigate("/admin/execution-pipelines")}
        />
      ) : (
        <ListView
          query={listQuery}
          page={page}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
        />
      )}
    </EntityListPage>
  )
}

function BoardView({
  pipelinesLoading,
  pipelinesError,
  onRetryPipelines,
  pipelines,
  activePipelines,
  selectedPipeline,
  boardPipelineId,
  onPipelineChange,
  query,
  canManagePipelines,
  onManagePipelines,
}: {
  pipelinesLoading: boolean
  pipelinesError: boolean
  onRetryPipelines: () => void
  pipelines: ExecutionPipeline[]
  activePipelines: ExecutionPipeline[]
  selectedPipeline?: ExecutionPipeline
  boardPipelineId: string
  onPipelineChange: (pipelineId: string) => void
  query: ReturnType<typeof useExecutionCases>
  canManagePipelines: boolean
  onManagePipelines: () => void
}) {
  if (pipelinesLoading) return <LoadingState rows={4} />
  if (pipelinesError) {
    return (
      <ErrorState
        title="دریافت پایپلاین‌های اجرایی انجام نشد"
        description="اتصال یا دسترسی خود را بررسی کنید و دوباره تلاش کنید."
        retryLabel={uiText.common.retry}
        onRetry={onRetryPipelines}
      />
    )
  }
  if (!pipelines.length) {
    return (
      <EmptyState
        icon={ClipboardList}
        title="هنوز پایپلاین اجرایی تعریف نشده است"
        description="برای شروع، یک پایپلاین با مراحل و مسیرهای دلخواه تعریف و فعال کنید."
        action={
          canManagePipelines ? (
            <Button className="rounded-xl" onClick={onManagePipelines}>
              مدیریت پایپلاین‌ها
            </Button>
          ) : (
            <ExecutionPermissionNotice>
              برای تعریف پایپلاین با مدیر سیستم هماهنگ کنید.
            </ExecutionPermissionNotice>
          )
        }
      />
    )
  }
  if (!selectedPipeline || !boardPipelineId) {
    return (
      <EmptyState
        icon={ClipboardList}
        title="پایپلاین اجرایی انتخاب نشده است"
        description="یک پایپلاین را از فیلتر بالا انتخاب کنید."
      />
    )
  }

  const stages = [...selectedPipeline.stages].sort(
    (left, right) => left.sortOrder - right.sortOrder || left.name.localeCompare(right.name, "fa")
  )
  const cases = query.data?.data ?? []
  const grouped = new Map<string, ExecutionCase[]>()
  for (const item of cases) {
    const bucket = grouped.get(item.stageId) ?? []
    bucket.push(item)
    grouped.set(item.stageId, bucket)
  }
  const hasNext = query.data?.meta.hasNext

  return (
    <div className="grid min-w-0 gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--app-divider)] bg-[var(--app-surface)] px-3 py-2 text-xs text-[var(--app-text-secondary)]">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge tone={selectedPipeline.isActive ? "success" : "warning"} size="xs">
            {selectedPipeline.isActive ? "پایپلاین فعال" : "پایپلاین غیرفعال"}
          </StatusBadge>
          <span>{selectedPipeline.name}</span>
          {pipelines.length > 1 ? (
            <span className="inline-flex items-center gap-1">
              <label htmlFor="execution-board-pipeline" className="sr-only">
                انتخاب پایپلاین تابلوی مراحل
              </label>
              <NativeSelect
                id="execution-board-pipeline"
                size="compact"
                value={boardPipelineId}
                onChange={(event) => onPipelineChange(event.target.value)}
                className="min-w-44"
                aria-label="انتخاب پایپلاین تابلوی مراحل"
              >
                {pipelines.map((pipeline) => (
                  <option key={pipeline.id} value={pipeline.id}>
                    {pipeline.name}
                    {pipeline.isActive ? "" : " (غیرفعال)"}
                  </option>
                ))}
              </NativeSelect>
            </span>
          ) : null}
          {activePipelines.length === 0 ? (
            <span className="text-[var(--warning-foreground)]">
              پایپلاین غیرفعال است؛ ایجاد پرونده جدید ممکن نیست.
            </span>
          ) : null}
        </div>
        <span>
          {query.data
            ? `${query.data.meta.total.toLocaleString("fa-IR")} پرونده`
            : ""}
        </span>
      </div>

      {query.isLoading ? (
        <LoadingState rows={4} />
      ) : query.isError ? (
        <ErrorState
          title="دریافت پرونده‌های اجرایی انجام نشد"
          description="اتصال یا دسترسی خود را بررسی کنید و دوباره تلاش کنید."
          retryLabel={uiText.common.retry}
          onRetry={() => void query.refetch()}
        />
      ) : (
        <>
          {hasNext ? (
            <p className="rounded-xl border border-[var(--warning)]/20 bg-[var(--warning-light)] px-3 py-2 text-xs leading-6 text-[var(--app-text-secondary)]">
              فقط ۱۰۰ پرونده اول این پایپلاین در تابلو آمده است. برای دیدن
              پرونده‌های بیشتر از نمای فهرست یا جستجو استفاده کنید.
            </p>
          ) : null}
          <div className="flex w-full min-w-0 gap-3 overflow-x-auto pb-2" dir="rtl">
            {stages.map((stage) => {
              const stageCases = grouped.get(stage.id) ?? []
              return (
                <SurfaceCard
                  key={stage.id}
                  className="flex min-h-[300px] w-[290px] shrink-0 flex-col overflow-hidden"
                >
                  <header className="border-b border-[var(--app-divider)] bg-[var(--app-background)]/55 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          className="size-2.5 shrink-0 rounded-full"
                          style={{
                            backgroundColor:
                              stage.color || "var(--app-primary)",
                          }}
                          aria-hidden="true"
                        />
                        <h2 className="truncate text-xs font-bold text-[var(--app-heading)]">
                          {stage.name}
                        </h2>
                      </div>
                      <span className="rounded-full bg-[var(--secondary)] px-2 py-0.5 text-[0.6875rem] font-bold">
                        {stageCases.length.toLocaleString("fa-IR")}
                      </span>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      {stage.isInitial ? (
                        <StatusBadge tone="primary" size="xs">
                          مرحله آغازین
                        </StatusBadge>
                      ) : null}
                      {stage.outcome ? (
                        <ExecutionOutcomeBadge outcome={stage.outcome} />
                      ) : null}
                      {!stage.isActive ? (
                        <StatusBadge tone="neutral" size="xs">
                          غیرفعال
                        </StatusBadge>
                      ) : null}
                      {stage.requireChecklist ? (
                        <StatusBadge tone="warning" size="xs">
                          چک‌لیست الزامی
                        </StatusBadge>
                      ) : null}
                    </div>
                  </header>
                  <div className="grid min-h-0 flex-1 content-start gap-2 overflow-y-auto p-2.5">
                    {stageCases.length ? (
                      stageCases.map((item) => (
                        <ExecutionCaseCard key={item.id} item={item} compact />
                      ))
                    ) : (
                      <p className="rounded-xl border border-dashed border-[var(--app-divider)] p-3 text-center text-[0.6875rem] text-[var(--app-text-secondary)]">
                        پرونده‌ای در این مرحله نیست
                      </p>
                    )}
                  </div>
                </SurfaceCard>
              )
            })}
          </div>
        </>
      )}
    </div>
  )
}

function ListView({
  query,
  page,
  pageSize,
  onPageChange,
  onPageSizeChange,
}: {
  query: ReturnType<typeof useExecutionCases>
  page: number
  pageSize: number
  onPageChange: (page: number) => void
  onPageSizeChange: (pageSize: number) => void
}) {
  if (query.isLoading) return <LoadingState rows={4} />
  if (query.isError) {
    return (
      <ErrorState
        title="دریافت پرونده‌های اجرایی انجام نشد"
        description="اتصال یا دسترسی خود را بررسی کنید و دوباره تلاش کنید."
        retryLabel={uiText.common.retry}
        onRetry={() => void query.refetch()}
      />
    )
  }
  if (!query.data?.data.length) {
    return (
      <EmptyState
        icon={ClipboardList}
        title="پرونده‌ای پیدا نشد"
        description="فیلترها را تغییر دهید یا از صفحه جزئیات یک فرصت فروش موفق پرونده اجرایی ایجاد کنید."
      />
    )
  }

  return (
    <div className="grid min-w-0 gap-3">
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {query.data.data.map((item) => (
          <ExecutionCaseCard key={item.id} item={item} showPipeline />
        ))}
      </div>
      <PaginationControls
        page={page}
        pageCount={query.data.meta.totalPages}
        total={query.data.meta.total}
        pageSize={pageSize}
        onPageSizeChange={onPageSizeChange}
        onPageChange={onPageChange}
        disabled={query.isFetching}
      />
    </div>
  )
}
