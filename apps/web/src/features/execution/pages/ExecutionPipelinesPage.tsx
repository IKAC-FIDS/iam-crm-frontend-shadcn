import {
  ArrowLeftRight,
  CheckCircle2,
  Circle,
  GitBranch,
  Pencil,
  Plus,
  Power,
  Settings2,
  Waypoints,
  XCircle,
} from "lucide-react"
import { useMemo, useState } from "react"
import { toast } from "sonner"

import { ContentSection } from "@/components/shared/ContentSection"
import { EmptyState } from "@/components/shared/EmptyState"
import { EntityListPage } from "@/components/shared/EntityListPage"
import { ErrorState } from "@/components/shared/ErrorState"
import { LoadingState } from "@/components/shared/LoadingState"
import { PageHero } from "@/components/shared/PageHero"
import { StatusBadge } from "@/components/shared/StatusBadge"
import { SurfaceCard } from "@/components/shared/SurfaceCard"
import { getApiErrorMessage } from "@/lib/apiResponse"
import { useAuthStore } from "@/store/authStore"
import { Button } from "@workspace/ui/components/button"
import { Input } from "@workspace/ui/components/input"

import {
  CreateExecutionPipelineDialog,
  EditExecutionPipelineDialog,
  ExecutionStageFormDialog,
  ExecutionTransitionFormDialog,
} from "../components/ExecutionPipelineDialogs"
import {
  ExecutionOutcomeBadge,
  ExecutionPermissionNotice,
} from "../components/ExecutionPrimitives"
import {
  useExecutionPipelines,
  useSaveExecutionTransition,
  useUpdateExecutionPipeline,
} from "../hooks"
import type {
  ExecutionPipeline,
  ExecutionStage,
  ExecutionTransition,
} from "../types"
import {
  executionPipelineIssues,
} from "../utils"

export function ExecutionPipelinesPage() {
  const user = useAuthStore((state) => state.user)
  const permissions = user?.permissions ?? []
  const canView = permissions.includes("execution-pipeline:view")
  const canManage =
    canView && permissions.includes("execution-pipeline:manage")
  const canAssign = permissions.includes("execution-case:assign")
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [search, setSearch] = useState("")
  const [createOpen, setCreateOpen] = useState(false)
  const pipelinesQuery = useExecutionPipelines(
    { page: 1, limit: 100 },
    canView
  )
  const pipelines = useMemo(
    () => pipelinesQuery.data?.data ?? [],
    [pipelinesQuery.data]
  )
  const filteredPipelines = useMemo(() => {
    const term = search.trim().toLowerCase()
    if (!term) return pipelines
    return pipelines.filter(
      (pipeline) =>
        pipeline.name.toLowerCase().includes(term) ||
        pipeline.code.toLowerCase().includes(term)
    )
  }, [pipelines, search])
  const selected =
    pipelines.find((pipeline) => pipeline.id === selectedId) ??
    filteredPipelines[0] ??
    pipelines[0] ??
    null

  async function refresh() {
    await pipelinesQuery.refetch()
  }

  if (!canView) {
    return (
      <ErrorState
        title="دسترسی محدود"
        description="شما مجوز مشاهده پایپلاین‌های اجرایی را ندارید."
      />
    )
  }

  return (
    <EntityListPage>
      <PageHero
        title="پایپلاین‌های اجرایی"
        description="پایپلاین‌های نصب، راه‌اندازی و نگهداری را با مراحل و مسیرهای دلخواه تعریف و مدیریت کنید."
        accessBadge={{ label: "تنظیمات فرآیند اجرا", icon: Settings2 }}
        onRefresh={refresh}
        refreshing={pipelinesQuery.isFetching}
        primaryAction={
          canManage
            ? {
                label: "ایجاد پایپلاین",
                icon: Plus,
                onClick: () => setCreateOpen(true),
              }
            : undefined
        }
      />

      {pipelinesQuery.isLoading ? (
        <LoadingState rows={4} />
      ) : pipelinesQuery.isError ? (
        <ErrorState
          title="دریافت پایپلاین‌های اجرایی انجام نشد"
          description="اتصال یا دسترسی خود را بررسی کنید و دوباره تلاش کنید."
          retryLabel="تلاش دوباره"
          onRetry={() => void pipelinesQuery.refetch()}
        />
      ) : !pipelines.length ? (
        <EmptyState
          icon={GitBranch}
          title="هنوز پایپلاین اجرایی تعریف نشده است"
          description={
            canManage
              ? "برای شروع یک پایپلاین بسازید، مراحل و مسیرهای آن را تعریف کنید و سپس آن را فعال کنید."
              : "برای تعریف پایپلاین با مدیر سیستم هماهنگ کنید."
          }
          action={
            canManage ? (
              <Button
                className="rounded-xl"
                onClick={() => setCreateOpen(true)}
              >
                <Plus className="size-4" />
                ایجاد پایپلاین
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid min-w-0 items-start gap-4 lg:grid-cols-[300px_minmax(0,1fr)]">
          <SurfaceCard className="min-w-0 overflow-hidden">
            <div className="border-b border-[var(--app-divider)] p-3">
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="جستجوی پایپلاین..."
                aria-label="جستجوی پایپلاین اجرایی"
                className="h-10 rounded-xl"
              />
            </div>
            <div className="grid max-h-[70vh] gap-1.5 overflow-y-auto p-2">
              {filteredPipelines.length ? (
                filteredPipelines.map((pipeline) => {
                  const active = selected?.id === pipeline.id
                  return (
                    <Button
                      key={pipeline.id}
                      type="button"
                      variant={active ? "default" : "ghost"}
                      className="h-auto w-full flex-col items-stretch gap-1.5 rounded-xl px-3 py-2.5 text-start"
                      onClick={() => setSelectedId(pipeline.id)}
                      aria-pressed={active}
                    >
                      <span className="flex items-center justify-between gap-2">
                        <span className="min-w-0 truncate text-xs font-bold">
                          {pipeline.name}
                        </span>
                        <StatusBadge
                          tone={pipeline.isActive ? "success" : "warning"}
                          size="xs"
                        >
                          {pipeline.isActive ? "فعال" : "غیرفعال"}
                        </StatusBadge>
                      </span>
                      <span className="flex flex-wrap items-center gap-2 text-[0.6875rem] opacity-75">
                        <span dir="ltr">{pipeline.code}</span>
                        <span>·</span>
                        <span>
                          {(pipeline.stages?.length ?? 0).toLocaleString("fa-IR")} مرحله
                        </span>
                      </span>
                    </Button>
                  )
                })
              ) : (
                <p className="p-4 text-center text-xs text-[var(--app-text-secondary)]">
                  پایپلاینی با این عبارت پیدا نشد.
                </p>
              )}
            </div>
          </SurfaceCard>

          {selected ? (
            <PipelineDetail
              key={selected.id}
              pipeline={selected}
              canManage={canManage}
              canAssign={canAssign}
            />
          ) : (
            <EmptyState
              icon={GitBranch}
              title="پایپلاینی انتخاب نشده است"
              description="یک پایپلاین را از فهرست انتخاب کنید."
            />
          )}
        </div>
      )}

      {createOpen && canManage ? (
        <CreateExecutionPipelineDialog
          canAssign={canAssign}
          onClose={() => setCreateOpen(false)}
          onCreated={(created) => setSelectedId(created.id)}
        />
      ) : null}
    </EntityListPage>
  )
}

function PipelineDetail({
  pipeline,
  canManage,
  canAssign,
}: {
  pipeline: ExecutionPipeline
  canManage: boolean
  canAssign: boolean
}) {
  const updatePipeline = useUpdateExecutionPipeline()
  const saveTransition = useSaveExecutionTransition(pipeline.id)
  const [editOpen, setEditOpen] = useState(false)
  const [stageDialog, setStageDialog] = useState<ExecutionStage | "NEW" | null>(
    null
  )
  const [transitionOpen, setTransitionOpen] = useState(false)
  const issues = executionPipelineIssues(pipeline)
  const stages = [...(pipeline.stages ?? [])].sort(
    (left, right) =>
      left.sortOrder - right.sortOrder || left.name.localeCompare(right.name, "fa")
  )
  const stageMap = new Map(stages.map((stage) => [stage.id, stage]))
  const transitions = [...(pipeline.transitions ?? [])].sort((left, right) => {
    const leftFrom = stageMap.get(left.fromStageId)?.sortOrder ?? 0
    const rightFrom = stageMap.get(right.fromStageId)?.sortOrder ?? 0
    return (
      leftFrom - rightFrom ||
      left.toStageId.localeCompare(right.toStageId)
    )
  })
  const togglePending = updatePipeline.isPending
  const transitionPending = saveTransition.isPending

  async function toggleActive() {
    if (togglePending) return
    if (!pipeline.isActive && issues.length) {
      toast.error("ابتدا ایرادهای آماده‌سازی پایپلاین را برطرف کنید.")
      return
    }
    try {
      await updatePipeline.mutateAsync({
        id: pipeline.id,
        payload: {
          expectedRevision: pipeline.revision,
          isActive: !pipeline.isActive,
        },
      })
      toast.success(
        pipeline.isActive
          ? "پایپلاین غیرفعال شد؛ پرونده‌های جاری مسیر خود را ادامه می‌دهند."
          : "پایپلاین فعال شد و برای ایجاد پرونده جدید در دسترس است."
      )
    } catch (error) {
      toast.error(getApiErrorMessage(error, "تغییر وضعیت پایپلاین انجام نشد."))
    }
  }

  async function toggleTransition(
    transition: ExecutionTransition,
    patch: Partial<Pick<ExecutionTransition, "isActive" | "requireNote">>
  ) {
    if (transitionPending) return
    try {
      await saveTransition.mutateAsync({
        expectedRevision: pipeline.revision,
        fromStageId: transition.fromStageId,
        toStageId: transition.toStageId,
        isActive: patch.isActive ?? transition.isActive,
        requireNote: patch.requireNote ?? transition.requireNote,
      })
      toast.success("تنظیمات مسیر انتقال به‌روزرسانی شد.")
    } catch (error) {
      toast.error(getApiErrorMessage(error, "به‌روزرسانی مسیر انتقال انجام نشد."))
    }
  }

  return (
    <div className="grid min-w-0 gap-4">
      <SurfaceCard className="p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-bold break-words text-[var(--app-heading)]">
                {pipeline.name}
              </h2>
              <StatusBadge tone={pipeline.isActive ? "success" : "warning"}>
                {pipeline.isActive ? "فعال" : "غیرفعال"}
              </StatusBadge>
            </div>
            <p className="mt-1 text-xs text-[var(--app-text-secondary)]" dir="ltr">
              {pipeline.code}
            </p>
            {pipeline.description ? (
              <p className="mt-2 max-w-2xl text-xs leading-6 text-[var(--app-text-secondary)]">
                {pipeline.description}
              </p>
            ) : null}
            <div className="mt-3 flex flex-wrap items-center gap-2 text-[0.6875rem] text-[var(--app-text-secondary)]">
              <span>نسخه {pipeline.revision.toLocaleString("fa-IR")}</span>
              <span>·</span>
              <span>
                تیم پیش‌فرض: {pipeline.defaultTeam?.name || "تعیین نشده"}
              </span>
            </div>
          </div>
          {canManage ? (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="rounded-xl"
                onClick={() => setEditOpen(true)}
              >
                <Pencil className="size-4" />
                ویرایش مشخصات
              </Button>
              <Button
                type="button"
                size="sm"
                variant={pipeline.isActive ? "outline" : "default"}
                className="rounded-xl"
                disabled={togglePending || (!pipeline.isActive && issues.length > 0)}
                onClick={() => void toggleActive()}
              >
                <Power className="size-4" />
                {togglePending
                  ? "در حال ذخیره..."
                  : pipeline.isActive
                    ? "غیرفعال‌سازی"
                    : "فعال‌سازی"}
              </Button>
            </div>
          ) : null}
        </div>

        {pipeline.isActive ? (
          <p className="mt-4 rounded-xl border border-[var(--info)]/20 bg-[var(--info-light)]/65 p-3 text-xs leading-6 text-[var(--app-text-secondary)]">
            این پایپلاین فعال است. برای افزودن یا ویرایش مراحل و مسیرهای انتقال
            ابتدا آن را غیرفعال کنید؛ پرونده‌های جاری همچنان مسیر خود را ادامه
            می‌دهند.
          </p>
        ) : null}
        {!pipeline.isActive && issues.length ? (
          <div className="mt-4 rounded-xl border border-[var(--warning)]/20 bg-[var(--warning-light)] p-3">
            <p className="text-xs font-bold text-[var(--app-text-secondary)]">
              برای فعال‌سازی پایپلاین این موارد را برطرف کنید:
            </p>
            <ul className="mt-2 list-inside list-disc space-y-1 text-xs leading-6 text-[var(--app-text-secondary)]">
              {issues.map((issue) => (
                <li key={issue}>{issue}</li>
              ))}
            </ul>
          </div>
        ) : null}
      </SurfaceCard>

      <ContentSection
        title="مراحل پایپلاین"
        icon={GitBranch}
        description="ترتیب مراحل، مرحله آغازین و مرحله‌های پایانی را اینجا تعریف کنید."
        action={
          canManage ? (
            <Button
              type="button"
              size="sm"
              className="rounded-xl"
              disabled={pipeline.isActive}
              onClick={() => setStageDialog("NEW")}
            >
              <Plus className="size-4" />
              افزودن مرحله
            </Button>
          ) : undefined
        }
      >
        {stages.length ? (
          <div className="grid gap-2 md:grid-cols-2">
            {stages.map((stage) => (
              <article
                key={stage.id}
                className="min-w-0 rounded-xl border border-[var(--app-divider)] bg-[var(--app-background)]/55 p-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-start gap-2">
                    <span
                      className="mt-1 size-2.5 shrink-0 rounded-full"
                      style={{
                        backgroundColor: stage.color || "var(--app-primary)",
                      }}
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <h3 className="text-xs font-bold break-words text-[var(--app-heading)]">
                        {stage.name}
                      </h3>
                      <p
                        className="mt-0.5 text-[0.6875rem] text-[var(--app-text-secondary)]"
                        dir="ltr"
                      >
                        {stage.code}
                      </p>
                    </div>
                  </div>
                  {canManage ? (
                    <Button
                      type="button"
                      size="icon-sm"
                      variant="ghost"
                      className="size-8 shrink-0 rounded-lg"
                      aria-label={`ویرایش مرحله ${stage.name}`}
                      disabled={pipeline.isActive}
                      onClick={() => setStageDialog(stage)}
                    >
                      <Pencil className="size-3.5" />
                    </Button>
                  ) : null}
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <StatusBadge tone="neutral" size="xs">
                    ترتیب {stage.sortOrder.toLocaleString("fa-IR")}
                  </StatusBadge>
                  {stage.isInitial ? (
                    <StatusBadge tone="primary" size="xs">
                      مرحله آغازین
                    </StatusBadge>
                  ) : null}
                  {stage.outcome ? (
                    <ExecutionOutcomeBadge outcome={stage.outcome} />
                  ) : null}
                  <StatusBadge
                    tone={stage.isActive ? "success" : "neutral"}
                    size="xs"
                  >
                    {stage.isActive ? "فعال" : "غیرفعال"}
                  </StatusBadge>
                  {stage.requireChecklist ? (
                    <StatusBadge tone="warning" size="xs">
                      چک‌لیست الزامی
                    </StatusBadge>
                  ) : null}
                  {stage.maxDurationDays ? (
                    <StatusBadge tone="neutral" size="xs">
                      حداکثر {stage.maxDurationDays.toLocaleString("fa-IR")} روز
                    </StatusBadge>
                  ) : null}
                </div>
                {stage.description ? (
                  <p className="mt-2 text-[0.6875rem] leading-5 text-[var(--app-text-secondary)]">
                    {stage.description}
                  </p>
                ) : null}
              </article>
            ))}
          </div>
        ) : (
          <EmptyState
            icon={GitBranch}
            title="هنوز مرحله‌ای تعریف نشده است"
            description="با افزودن یک مرحله آغازین و یک مرحله تکمیل شروع کنید."
          />
        )}
        {canManage && pipeline.isActive ? (
          <ExecutionPermissionNotice>
            برای ویرایش مراحل، ابتدا پایپلاین را غیرفعال کنید.
          </ExecutionPermissionNotice>
        ) : null}
      </ContentSection>

      <ContentSection
        title="مسیرهای انتقال"
        icon={Waypoints}
        description="فقط انتقال‌های فعال در پایپلاین به تیم اجرا نمایش داده می‌شوند."
        action={
          canManage ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="rounded-xl"
              disabled={pipeline.isActive}
              onClick={() => setTransitionOpen(true)}
            >
              <ArrowLeftRight className="size-4" />
              افزودن مسیر
            </Button>
          ) : undefined
        }
      >
        {transitions.length ? (
          <div className="grid gap-2">
            {transitions.map((transition) => {
              const from = stageMap.get(transition.fromStageId)
              const to = stageMap.get(transition.toStageId)
              return (
                <div
                  key={transition.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--app-divider)] bg-[var(--app-background)]/55 p-3"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[var(--app-heading)]">
                      از «{from?.name || "مرحله حذف‌شده"}» به «
                      {to?.name || "مرحله حذف‌شده"}»
                    </p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      <StatusBadge
                        tone={transition.isActive ? "success" : "neutral"}
                        size="xs"
                      >
                        {transition.isActive ? "فعال" : "غیرفعال"}
                      </StatusBadge>
                      {transition.requireNote ? (
                        <StatusBadge tone="warning" size="xs">
                          توضیح اجباری
                        </StatusBadge>
                      ) : null}
                    </div>
                  </div>
                  {canManage ? (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-8 rounded-lg text-[0.6875rem]"
                        disabled={pipeline.isActive || transitionPending}
                        onClick={() =>
                          void toggleTransition(transition, {
                            isActive: !transition.isActive,
                          })
                        }
                      >
                        {transition.isActive ? (
                          <XCircle className="size-3.5" />
                        ) : (
                          <CheckCircle2 className="size-3.5" />
                        )}
                        {transition.isActive ? "غیرفعال‌سازی" : "فعال‌سازی"}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-8 rounded-lg text-[0.6875rem]"
                        disabled={pipeline.isActive || transitionPending}
                        onClick={() =>
                          void toggleTransition(transition, {
                            requireNote: !transition.requireNote,
                          })
                        }
                      >
                        <Circle className="size-3.5" />
                        {transition.requireNote
                          ? "حذف الزام توضیح"
                          : "الزام توضیح"}
                      </Button>
                    </div>
                  ) : null}
                </div>
              )
            })}
          </div>
        ) : (
          <EmptyState
            icon={Waypoints}
            title="هنوز مسیر انتقالی تعریف نشده است"
            description="برای هر مرحله مشخص کنید تیم اجرا به کدام مرحله‌ها می‌تواند منتقل شود."
          />
        )}
        {canManage && pipeline.isActive ? (
          <ExecutionPermissionNotice>
            برای ویرایش مسیرهای انتقال، ابتدا پایپلاین را غیرفعال کنید.
          </ExecutionPermissionNotice>
        ) : null}
      </ContentSection>

      {editOpen && canManage ? (
        <EditExecutionPipelineDialog
          pipeline={pipeline}
          canAssign={canAssign}
          onClose={() => setEditOpen(false)}
        />
      ) : null}
      {stageDialog && canManage ? (
        <ExecutionStageFormDialog
          pipeline={pipeline}
          stage={stageDialog === "NEW" ? undefined : stageDialog}
          onClose={() => setStageDialog(null)}
        />
      ) : null}
      {transitionOpen && canManage ? (
        <ExecutionTransitionFormDialog
          pipeline={pipeline}
          onClose={() => setTransitionOpen(false)}
        />
      ) : null}
    </div>
  )
}
