import {
  ArrowLeftRight,
  ClipboardList,
  History,
  Link2,
  ListChecks,
  PauseCircle,
  Pencil,
  PlayCircle,
  UserRoundCog,
} from "lucide-react"
import { useState, type FormEvent, type ReactNode } from "react"
import { Link, useNavigate, useParams } from "react-router-dom"
import { toast } from "sonner"

import { ArtifactPanel } from "@/features/artifacts/components/ArtifactPanel"
import { ContentSection } from "@/components/shared/ContentSection"
import { EmptyState } from "@/components/shared/EmptyState"
import { ErrorState } from "@/components/shared/ErrorState"
import { LoadingState } from "@/components/shared/LoadingState"
import { PageHero, type PageAction } from "@/components/shared/PageHero"
import { PaginationControls } from "@/components/shared/PaginationControls"
import { StatusBadge } from "@/components/shared/StatusBadge"
import { getApiErrorMessage } from "@/lib/apiResponse"
import { useAuthStore } from "@/store/authStore"
import { Button } from "@workspace/ui/components/button"
import { Checkbox } from "@workspace/ui/components/checkbox"
import { Input } from "@workspace/ui/components/input"
import { Textarea } from "@workspace/ui/components/textarea"

import {
  AssignExecutionCaseDialog,
  ExecutionCaseStatusDialog,
  LinkExecutionTaskDialog,
  TransitionExecutionCaseDialog,
} from "../components/ExecutionCaseDialogs"
import { EditExecutionCaseDialog } from "../components/ExecutionCaseFormDialog"
import {
  ExecutionDetailField,
  ExecutionOutcomeBadge,
  ExecutionPermissionNotice,
  ExecutionPriorityLabel,
  ExecutionStageBadge,
  ExecutionStatusBadge,
} from "../components/ExecutionPrimitives"
import {
  useAddExecutionCaseNote,
  useAddExecutionChecklistItem,
  useCompleteExecutionChecklistItem,
  useExecutionCase,
  useExecutionCaseHistory,
  useExecutionCaseTasks,
  useExecutionPipeline,
} from "../hooks"
import type { ExecutionCaseHistoryEntry } from "../types"
import {
  EXECUTION_CASE_STATUS_LABELS,
  executionHistoryActionLabel,
  formatExecutionDate,
  formatExecutionDateTime,
  getAvailableExecutionTransitions,
  isExecutionCaseClosed,
  isExecutionCaseReceipt,
} from "../utils"

function DetailGrid({ children }: { children: ReactNode }) {
  return <dl className="grid gap-2 sm:grid-cols-2">{children}</dl>
}

function historyMetadataSummary(entry: ExecutionCaseHistoryEntry) {
  const metadata = entry.metadata ?? {}
  if (
    typeof metadata.fromStageName === "string" &&
    typeof metadata.toStageName === "string"
  ) {
    return `از «${metadata.fromStageName}» به «${metadata.toStageName}»`
  }
  if (
    typeof metadata.fromStatus === "string" &&
    typeof metadata.toStatus === "string"
  ) {
    const from = EXECUTION_CASE_STATUS_LABELS[
      metadata.fromStatus as keyof typeof EXECUTION_CASE_STATUS_LABELS
    ] ?? metadata.fromStatus
    const to = EXECUTION_CASE_STATUS_LABELS[
      metadata.toStatus as keyof typeof EXECUTION_CASE_STATUS_LABELS
    ] ?? metadata.toStatus
    return `از ${from} به ${to}`
  }
  if (typeof metadata.title === "string") return metadata.title
  return ""
}

const taskStatusTones: Record<string, "success" | "warning" | "neutral" | "error" | "info"> = {
  TODO: "neutral",
  IN_PROGRESS: "info",
  DONE: "success",
  CANCELLED: "error",
}

const taskStatusLabels: Record<string, string> = {
  TODO: "برای انجام",
  IN_PROGRESS: "در حال انجام",
  DONE: "انجام‌شده",
  CANCELLED: "لغوشده",
}

export function ExecutionCaseDetailPage() {
  const { caseId = "" } = useParams()
  const navigate = useNavigate()
  const user = useAuthStore((state) => state.user)
  const permissions = user?.permissions ?? []
  const canView = permissions.includes("execution-case:view")
  const canUpdate = permissions.includes("execution-case:update")
  const canAssign = permissions.includes("execution-case:assign")
  const canChangeStage = permissions.includes("execution-case:change-stage")
  const canViewPipelines = permissions.includes("execution-pipeline:view")
  const canViewTasks = permissions.includes("task:view")
  const canViewOpportunity = permissions.includes("opportunity:view")
  const [historyPage, setHistoryPage] = useState(1)
  const [taskPage, setTaskPage] = useState(1)
  const [editOpen, setEditOpen] = useState(false)
  const [assignOpen, setAssignOpen] = useState(false)
  const [transitionOpen, setTransitionOpen] = useState(false)
  const [statusOpen, setStatusOpen] = useState(false)
  const [linkTaskOpen, setLinkTaskOpen] = useState(false)
  const [noteText, setNoteText] = useState("")
  const [checklistTitle, setChecklistTitle] = useState("")
  const [checklistRequired, setChecklistRequired] = useState(true)

  const caseQuery = useExecutionCase(caseId, canView)
  const item = caseQuery.data
  const pipelineQuery = useExecutionPipeline(
    item?.pipelineId ?? "",
    canViewPipelines && Boolean(item?.pipelineId)
  )
  const historyQuery = useExecutionCaseHistory(
    caseId,
    historyPage,
    canView && Boolean(item)
  )
  const tasksQuery = useExecutionCaseTasks(
    caseId,
    taskPage,
    canView && canViewTasks && Boolean(item)
  )
  const noteMutation = useAddExecutionCaseNote(caseId)
  const addChecklist = useAddExecutionChecklistItem(caseId)
  const completeChecklist = useCompleteExecutionChecklistItem(caseId)

  if (!canView) {
    return (
      <ErrorState
        title="دسترسی محدود"
        description="شما مجوز مشاهده پرونده‌های اجرایی را ندارید."
      />
    )
  }
  if (caseQuery.isLoading) return <LoadingState rows={4} />
  if (caseQuery.isError || !item) {
    return (
      <ErrorState
        title="پرونده اجرایی در دسترس نیست"
        description={getApiErrorMessage(
          caseQuery.error,
          "پرونده موردنظر پیدا نشد یا به آن دسترسی ندارید."
        )}
        retryLabel="تلاش دوباره"
        onRetry={() => void caseQuery.refetch()}
      />
    )
  }

  const closed = isExecutionCaseClosed(item.status)
  const editable = canUpdate && !closed
  const canChangeStatus =
    editable && (item.status === "ACTIVE" || item.status === "ON_HOLD")
  const pipeline = pipelineQuery.data
  const targets = getAvailableExecutionTransitions(
    item,
    pipeline,
    permissions
  )
  const transitionDisabled =
    pipelineQuery.isLoading ||
    pipelineQuery.isError ||
    !pipeline ||
    targets.length === 0
  const companyName =
    item.opportunity?.company?.brandName ||
    item.opportunity?.company?.legalName ||
    "—"
  const checklistDone = (item.checklist ?? []).filter(
    (entry) => entry.isCompleted
  ).length
  const history = historyQuery.data
  const tasks = tasksQuery.data

  async function refresh() {
    const requests: Array<Promise<unknown>> = [caseQuery.refetch()]
    if (canViewPipelines && item?.pipelineId) requests.push(pipelineQuery.refetch())
    if (canView && item) requests.push(historyQuery.refetch())
    if (canViewTasks && item) requests.push(tasksQuery.refetch())
    await Promise.all(requests)
  }

  async function submitNote(event: FormEvent) {
    event.preventDefault()
    if (!noteText.trim() || noteMutation.isPending) return
    try {
      await noteMutation.mutateAsync({
        expectedRevision: item!.revision,
        note: noteText.trim(),
      })
      toast.success("یادداشت ثبت شد.")
      setNoteText("")
    } catch (error) {
      toast.error(getApiErrorMessage(error, "ثبت یادداشت انجام نشد."))
    }
  }

  async function toggleChecklistEntry(entryId: string, isCompleted: boolean) {
    if (completeChecklist.isPending) return
    try {
      await completeChecklist.mutateAsync({
        itemId: entryId,
        payload: {
          expectedRevision: item!.revision,
          isCompleted,
        },
      })
      toast.success("وضعیت چک‌لیست به‌روزرسانی شد.")
    } catch (error) {
      toast.error(getApiErrorMessage(error, "تغییر وضعیت چک‌لیست انجام نشد."))
    }
  }

  async function submitChecklist(event: FormEvent) {
    event.preventDefault()
    if (!checklistTitle.trim() || addChecklist.isPending) return
    try {
      await addChecklist.mutateAsync({
        expectedRevision: item!.revision,
        title: checklistTitle.trim(),
        isRequired: checklistRequired,
      })
      toast.success("آیتم چک‌لیست اضافه شد.")
      setChecklistTitle("")
      setChecklistRequired(true)
    } catch (error) {
      toast.error(getApiErrorMessage(error, "افزودن آیتم چک‌لیست انجام نشد."))
    }
  }

  const heroActions: PageAction[] = []
  if (editable) {
    heroActions.push({
      id: "edit",
      label: "ویرایش پرونده",
      icon: Pencil,
      variant: "outline",
      onClick: () => setEditOpen(true),
    })
  }
  if (canAssign && !closed) {
    heroActions.push({
      id: "assign",
      label: "واگذاری",
      icon: UserRoundCog,
      variant: "outline",
      onClick: () => setAssignOpen(true),
    })
  }
  if (canChangeStage && item.status === "ACTIVE" && !closed) {
    heroActions.push({
      id: "transition",
      label: "تغییر مرحله",
      icon: ArrowLeftRight,
      variant: "outline",
      disabled: transitionDisabled,
      onClick: () => setTransitionOpen(true),
    })
  }
  if (canChangeStatus) {
    heroActions.push({
      id: "status",
      label: item.status === "ON_HOLD" ? "ادامه پرونده" : "توقف پرونده",
      icon: item.status === "ON_HOLD" ? PlayCircle : PauseCircle,
      variant: item.status === "ON_HOLD" ? "default" : "outline",
      onClick: () => setStatusOpen(true),
    })
  }

  return (
    <div className="mx-auto grid w-full max-w-[1440px] min-w-0 gap-4" dir="rtl">
      <PageHero
        title={item.title}
        description={`${item.pipeline.name} · ${companyName}`}
        accessBadge={{ label: "پرونده اجرایی", icon: ClipboardList }}
        onBack={() => navigate("/execution")}
        onRefresh={refresh}
        refreshing={
          caseQuery.isFetching ||
          historyQuery.isFetching ||
          tasksQuery.isFetching ||
          pipelineQuery.isFetching
        }
        metadata={
          <>
            <ExecutionStatusBadge status={item.status} />
            <ExecutionStageBadge stage={item.stage} />
            <span className="rounded-full bg-[var(--app-background)] px-2.5 py-1 text-xs text-[var(--app-text-secondary)]">
              پایپلاین: {item.pipeline.name}
            </span>
            <span className="rounded-full bg-[var(--app-background)] px-2.5 py-1 text-xs text-[var(--app-text-secondary)]">
              اولویت: <ExecutionPriorityLabel priority={item.priority} />
            </span>
            {item.holdReason ? (
              <span className="rounded-full bg-[var(--warning-light)] px-2.5 py-1 text-xs text-[var(--app-text-secondary)]">
                دلیل توقف: {item.holdReason}
              </span>
            ) : null}
          </>
        }
        secondaryActions={heroActions}
      />

      {canChangeStage && !closed && !canViewPipelines ? (
        <ExecutionPermissionNotice>
          برای مشاهده مسیرهای انتقال و تغییر مرحله، مجوز مشاهده پایپلاین‌های
          اجرایی لازم است.
        </ExecutionPermissionNotice>
      ) : null}
      {canChangeStage &&
      item.status === "ACTIVE" &&
      !closed &&
      canViewPipelines &&
      !pipelineQuery.isLoading &&
      !pipelineQuery.isError &&
      pipeline &&
      targets.length === 0 ? (
        <ExecutionPermissionNotice>
          در حال حاضر مسیر انتقال مجازی از مرحله «{item.stage.name}» تعریف نشده
          است یا مجوز بستن پرونده را ندارید.
        </ExecutionPermissionNotice>
      ) : null}

      <div className="grid min-w-0 items-start gap-4 lg:grid-cols-2">
        <ContentSection
          title="مشخصات پرونده"
          icon={ClipboardList}
          description="اطلاعات تحویل‌شده از فروش و وضعیت فعلی اجرا"
        >
          <DetailGrid>
            <ExecutionDetailField label="شرکت">
              {item.opportunity?.company?.id && permissions.includes("company:view") ? (
                <Link
                  to={`/companies/${item.opportunity.company.id}`}
                  className="text-[var(--app-primary)] hover:underline"
                >
                  {companyName}
                </Link>
              ) : (
                companyName
              )}
            </ExecutionDetailField>
            <ExecutionDetailField label="فرصت فروش">
              {canViewOpportunity ? (
                <Link
                  to={`/opportunities/${item.opportunityId}`}
                  className="text-[var(--app-primary)] hover:underline"
                >
                  {item.opportunity?.title || item.opportunityId}
                </Link>
              ) : (
                item.opportunity?.title || "—"
              )}
            </ExecutionDetailField>
            <ExecutionDetailField label="پایپلاین">
              {item.pipeline.name} ({item.pipeline.code})
            </ExecutionDetailField>
            <ExecutionDetailField label="مرحله فعلی">
              <span className="inline-flex flex-wrap items-center gap-1.5">
                {item.stage.name}
                {item.stage.outcome ? (
                  <ExecutionOutcomeBadge outcome={item.stage.outcome} />
                ) : null}
              </span>
            </ExecutionDetailField>
            <ExecutionDetailField label="مسئول پرونده">
              {item.owner?.fullName || "تعیین نشده"}
            </ExecutionDetailField>
            <ExecutionDetailField label="تیم مسئول">
              {item.team?.name || "تعیین نشده"}
            </ExecutionDetailField>
            <ExecutionDetailField label="شروع برنامه‌ریزی‌شده">
              {formatExecutionDate(item.plannedStartAt)}
            </ExecutionDetailField>
            <ExecutionDetailField label="موعد تحویل">
              {formatExecutionDate(item.dueAt)}
            </ExecutionDetailField>
            <ExecutionDetailField label="تاریخ ایجاد">
              {formatExecutionDateTime(item.createdAt)}
            </ExecutionDetailField>
            <ExecutionDetailField label="ورود به مرحله فعلی">
              {formatExecutionDateTime(item.stageEnteredAt)}
            </ExecutionDetailField>
            {item.completedAt ? (
              <ExecutionDetailField label="تاریخ پایان">
                {formatExecutionDateTime(item.completedAt)}
              </ExecutionDetailField>
            ) : null}
            <ExecutionDetailField label="محل اجرا / شعبه">
              {item.location || "—"}
            </ExecutionDetailField>
            <ExecutionDetailField label="رابط مشتری">
              {item.customerContact || "—"}
            </ExecutionDetailField>
            <ExecutionDetailField label="توضیحات" wide>
              {item.description || "—"}
            </ExecutionDetailField>
            <ExecutionDetailField label="محدوده کار" wide>
              {item.scopeOfWork || "—"}
            </ExecutionDetailField>
            {item.completionSummary ? (
              <ExecutionDetailField label="گزارش تحویل نهایی" wide>
                {item.completionSummary}
              </ExecutionDetailField>
            ) : null}
          </DetailGrid>
        </ContentSection>

        <ContentSection
          title="چک‌لیست اجرا"
          icon={ListChecks}
          description={`${checklistDone.toLocaleString("fa-IR")} از ${(item.checklist ?? []).length.toLocaleString("fa-IR")} آیتم تکمیل شده است`}
        >
          {item.checklist?.length ? (
            <div className="grid gap-2">
              {item.checklist.map((entry) => (
                <div
                  key={entry.id}
                  className="flex items-start justify-between gap-3 rounded-xl border border-[var(--app-divider)] bg-[var(--app-background)]/55 p-3"
                >
                  <label className="flex min-w-0 cursor-pointer items-start gap-2.5 text-xs leading-6">
                    <Checkbox
                      checked={entry.isCompleted}
                      disabled={!editable || completeChecklist.isPending}
                      onChange={(event) =>
                        void toggleChecklistEntry(entry.id, event.target.checked)
                      }
                    />
                    <span className={entry.isCompleted ? "text-[var(--app-text-secondary)] line-through" : "font-medium text-[var(--app-heading)]"}>
                      {entry.title}
                    </span>
                  </label>
                  <StatusBadge tone={entry.isRequired ? "warning" : "neutral"} size="xs">
                    {entry.isRequired ? "الزامی" : "اختیاری"}
                  </StatusBadge>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={ListChecks}
              title="چک‌لیستی ثبت نشده"
              description="برای پیگیری بهتر کارها، آیتم‌های چک‌لیست این پرونده را اضافه کنید."
            />
          )}

          {editable ? (
            <form onSubmit={(event) => void submitChecklist(event)} className="mt-4 grid gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <Input
                  value={checklistTitle}
                  disabled={addChecklist.isPending}
                  onChange={(event) => setChecklistTitle(event.target.value)}
                  placeholder="عنوان آیتم چک‌لیست جدید"
                  aria-label="عنوان آیتم چک‌لیست"
                  className="h-11 min-w-[180px] flex-1 rounded-xl"
                />
                <Button
                  type="submit"
                  className="rounded-xl"
                  disabled={addChecklist.isPending || !checklistTitle.trim()}
                >
                  {addChecklist.isPending ? "در حال افزودن..." : "افزودن آیتم"}
                </Button>
              </div>
              <label className="flex w-fit cursor-pointer items-center gap-2 text-xs text-[var(--app-text-secondary)]">
                <Checkbox
                  checked={checklistRequired}
                  disabled={addChecklist.isPending}
                  onChange={(event) => setChecklistRequired(event.target.checked)}
                />
                تکمیل این آیتم برای خروج از مرحله الزامی باشد
              </label>
            </form>
          ) : null}
        </ContentSection>
      </div>

      <div className="grid min-w-0 items-start gap-4 lg:grid-cols-2">
        <ContentSection
          title="تسک‌های مرتبط"
          icon={Link2}
          description="تسک‌های هم‌سازمان یا مرتبط با فرصت این پرونده"
          action={
            editable && canViewTasks ? (
              <Button
                size="sm"
                variant="outline"
                className="rounded-xl"
                onClick={() => setLinkTaskOpen(true)}
              >
                <Link2 className="size-4" />
                اتصال تسک
              </Button>
            ) : undefined
          }
        >
          {!canViewTasks ? (
            <ExecutionPermissionNotice>
              برای مشاهده تسک‌های مرتبط، مجوز مشاهده تسک‌ها را نیاز دارید.
            </ExecutionPermissionNotice>
          ) : tasksQuery.isLoading ? (
            <LoadingState rows={2} />
          ) : tasksQuery.isError ? (
            <ErrorState
              title="دریافت تسک‌های مرتبط انجام نشد"
              description="دسترسی یا اتصال خود را بررسی کنید."
              retryLabel="تلاش دوباره"
              onRetry={() => void tasksQuery.refetch()}
            />
          ) : tasks?.data.length ? (
            <>
              <div className="grid gap-2">
                {tasks.data.map((task) => (
                  <Link
                    key={task.linkId}
                    to={`/tasks/${task.id}`}
                    className="flex min-w-0 items-center justify-between gap-3 rounded-xl border border-[var(--app-divider)] bg-[var(--app-background)]/55 p-3 transition hover:border-[var(--app-primary)]/30"
                  >
                    <span className="min-w-0 truncate text-xs font-bold text-[var(--app-heading)]">
                      {task.title}
                    </span>
                    <StatusBadge
                      tone={taskStatusTones[task.status] ?? "neutral"}
                      size="xs"
                    >
                      {taskStatusLabels[task.status] ?? task.status}
                    </StatusBadge>
                  </Link>
                ))}
              </div>
              {taskPage > 1 || tasks.meta.hasNext ? (
                <div className="mt-3 flex items-center justify-between gap-2 text-xs text-[var(--app-text-secondary)]">
                  <Button
                    size="sm"
                    variant="outline"
                    className="rounded-lg"
                    disabled={taskPage <= 1 || tasksQuery.isFetching}
                    onClick={() => setTaskPage((current) => Math.max(1, current - 1))}
                  >
                    قبلی
                  </Button>
                  <span>صفحه {taskPage.toLocaleString("fa-IR")}</span>
                  <Button
                    size="sm"
                    variant="outline"
                    className="rounded-lg"
                    disabled={!tasks.meta.hasNext || tasksQuery.isFetching}
                    onClick={() => setTaskPage((current) => current + 1)}
                  >
                    بعدی
                  </Button>
                </div>
              ) : null}
            </>
          ) : (
            <EmptyState
              icon={Link2}
              title="تسکی متصل نشده است"
              description="در صورت نیاز یک تسک موجود را به این پرونده متصل کنید."
            />
          )}
        </ContentSection>

        <ContentSection
          title="یادداشت و تاریخچه"
          icon={History}
          description="رویدادهای پرونده اجرایی و یادداشت‌های تیم"
        >
          {editable ? (
            <form onSubmit={(event) => void submitNote(event)} className="mb-4 grid gap-2">
              <Textarea
                value={noteText}
                disabled={noteMutation.isPending}
                onChange={(event) => setNoteText(event.target.value)}
                rows={2}
                className="rounded-xl"
                placeholder="یادداشت جدید برای ثبت در تاریخچه..."
                aria-label="یادداشت جدید"
              />
              <div className="flex justify-end">
                <Button
                  type="submit"
                  size="sm"
                  className="rounded-xl"
                  disabled={noteMutation.isPending || !noteText.trim()}
                >
                  {noteMutation.isPending ? "در حال ثبت..." : "ثبت یادداشت"}
                </Button>
              </div>
            </form>
          ) : null}

          {historyQuery.isLoading ? (
            <LoadingState rows={2} />
          ) : historyQuery.isError ? (
            <ErrorState
              title="دریافت تاریخچه انجام نشد"
              description="دوباره تلاش کنید."
              retryLabel="تلاش دوباره"
              onRetry={() => void historyQuery.refetch()}
            />
          ) : history?.data.length ? (
            <>
              <ol className="grid gap-2">
                {history.data.map((entry) => {
                  const summary = historyMetadataSummary(entry)
                  return (
                    <li
                      key={entry.id}
                      className="rounded-xl border border-[var(--app-divider)] bg-[var(--app-background)]/55 p-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[var(--app-heading)]">
                          {executionHistoryActionLabel(entry.action)}
                        </span>
                        <span className="text-[0.6875rem] text-[var(--app-text-secondary)]">
                          {formatExecutionDateTime(entry.createdAt)}
                        </span>
                      </div>
                      {summary ? (
                        <p className="mt-1 text-xs leading-6 text-[var(--app-text-secondary)]">
                          {summary}
                        </p>
                      ) : null}
                      {entry.note ? (
                        <p className="mt-2 rounded-lg bg-[var(--app-surface)] p-2 text-xs leading-6 break-words">
                          {entry.note}
                        </p>
                      ) : null}
                    </li>
                  )
                })}
              </ol>
              {history.meta.totalPages > 1 ? (
                <div className="mt-3">
                  <PaginationControls
                    page={history.meta.page}
                    pageCount={history.meta.totalPages}
                    total={history.meta.total}
                    pageSize={10}
                    onPageChange={setHistoryPage}
                    disabled={historyQuery.isFetching}
                  />
                </div>
              ) : null}
            </>
          ) : (
            <EmptyState
              icon={History}
              title="تاریخچه‌ای ثبت نشده است"
              description="رویدادهای تغییر مرحله، واگذاری و یادداشت‌ها اینجا نمایش داده می‌شوند."
            />
          )}
        </ContentSection>
      </div>

      <ArtifactPanel
        entityType="EXECUTION_CASE"
        entityId={item.id}
        title="فایل‌ها و مستندات پرونده"
        readOnly={!editable}
      />

      {editOpen ? (
        <EditExecutionCaseDialog item={item} onClose={() => setEditOpen(false)} />
      ) : null}
      {assignOpen && canAssign ? (
        <AssignExecutionCaseDialog
          item={item}
          onClose={() => setAssignOpen(false)}
          onDone={(result) => {
            if (isExecutionCaseReceipt(result)) navigate("/execution")
          }}
        />
      ) : null}
      {transitionOpen && canChangeStage && pipeline && targets.length ? (
        <TransitionExecutionCaseDialog
          item={item}
          targets={targets}
          onClose={() => setTransitionOpen(false)}
          onDone={(result) => {
            if (isExecutionCaseReceipt(result)) navigate("/execution")
          }}
        />
      ) : null}
      {statusOpen && canChangeStatus ? (
        <ExecutionCaseStatusDialog
          item={item}
          onClose={() => setStatusOpen(false)}
        />
      ) : null}
      {linkTaskOpen && editable && canViewTasks ? (
        <LinkExecutionTaskDialog
          item={item}
          linkedTaskIds={tasks?.data.map((task) => task.id) ?? []}
          onClose={() => setLinkTaskOpen(false)}
        />
      ) : null}
    </div>
  )
}
