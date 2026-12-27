import {
  ArrowLeftRight,
  Link2,
  PauseCircle,
  PlayCircle,
  UserRoundCog,
} from "lucide-react"
import { useState, type FormEvent, type ReactNode } from "react"
import { toast } from "sonner"

import { EmptyState } from "@/components/shared/EmptyState"
import { ErrorState } from "@/components/shared/ErrorState"
import { LoadingState } from "@/components/shared/LoadingState"
import { ResponsiveModal } from "@/components/shared/ResponsiveModal"
import { StatusBadge } from "@/components/shared/StatusBadge"
import { useTasks } from "@/features/tasks/hooks/useTasks"
import { getApiErrorMessage } from "@/lib/apiResponse"
import { formatJalaliDate } from "@/lib/date/jalali"
import { useDebouncedValue } from "@/lib/useDebouncedValue"
import { Button } from "@workspace/ui/components/button"
import { Input } from "@workspace/ui/components/input"
import { Label } from "@workspace/ui/components/label"
import { NativeSelect } from "@workspace/ui/components/native-select"
import { Textarea } from "@workspace/ui/components/textarea"

import {
  useAssignExecutionCase,
  useChangeExecutionCaseStatus,
  useExecutionOwnerOptions,
  useExecutionTeamOptions,
  useLinkExecutionCaseTask,
  useTransitionExecutionCase,
} from "../hooks"
import type {
  AvailableExecutionTransition,
} from "../utils"
import {
  requiredIncompleteChecklist,
  requiresChecklistCompletion,
} from "../utils"
import type {
  ExecutionCase,
  ExecutionCaseMutationResult,
} from "../types"

function DialogField({
  label,
  hint,
  children,
}: {
  label: string
  hint?: string
  children: ReactNode
}) {
  return (
    <div className="grid gap-1.5">
      <Label>{label}</Label>
      {children}
      {hint ? (
        <p className="text-[0.6875rem] leading-5 text-[var(--app-text-secondary)]">
          {hint}
        </p>
      ) : null}
    </div>
  )
}

export function AssignExecutionCaseDialog({
  item,
  onClose,
  onDone,
}: {
  item: ExecutionCase
  onClose: () => void
  onDone?: (result: ExecutionCaseMutationResult) => void
}) {
  const assign = useAssignExecutionCase(item.id)
  const teamsQuery = useExecutionTeamOptions(true)
  const [teamId, setTeamId] = useState(item.teamId ?? "")
  const [ownerId, setOwnerId] = useState(item.ownerId ?? "")
  const ownersQuery = useExecutionOwnerOptions(teamId || undefined, true)
  const pending = assign.isPending
  const hasAssignment = Boolean(teamId || ownerId)

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (pending || !hasAssignment) return
    try {
      const result = await assign.mutateAsync({
        expectedRevision: item.revision,
        ownerId: ownerId || null,
        teamId: teamId || null,
      })
      toast.success("واگذاری پرونده اجرایی به‌روزرسانی شد.")
      onDone?.(result)
      onClose()
    } catch (error) {
      toast.error(getApiErrorMessage(error, "واگذاری پرونده انجام نشد."))
    }
  }

  return (
    <ResponsiveModal
      open
      onClose={() => {
        if (!pending) onClose()
      }}
      icon={UserRoundCog}
      title="واگذاری پرونده اجرایی"
      description={item.title}
      size="sm"
    >
      <form onSubmit={(event) => void submit(event)} className="grid gap-4">
        <DialogField
          label="تیم مسئول"
          hint="مسئول باید عضو تیم انتخاب‌شده باشد؛ در صورت خالی‌بودن هر دو، واگذاری ممکن نیست."
        >
          <NativeSelect
            value={teamId}
            disabled={pending || teamsQuery.isLoading}
            onChange={(event) => {
              setTeamId(event.target.value)
              setOwnerId("")
            }}
            aria-label="تیم مسئول"
          >
            <option value="">بدون تیم</option>
            {(teamsQuery.data?.data ?? []).map((team) => (
              <option key={team.id} value={team.id}>
                {team.name}
              </option>
            ))}
          </NativeSelect>
        </DialogField>
        <DialogField
          label="مسئول پرونده"
          hint="فقط کاربران داخلی فعال سازمان و عضو تیم انتخاب‌شده قابل انتخاب هستند."
        >
          <NativeSelect
            value={ownerId}
            disabled={pending || ownersQuery.isLoading}
            onChange={(event) => setOwnerId(event.target.value)}
            aria-label="مسئول پرونده"
          >
            <option value="">بدون مسئول مشخص</option>
            {(ownersQuery.data?.data ?? []).map((owner) => (
              <option key={owner.id} value={owner.id}>
                {owner.fullName}
              </option>
            ))}
          </NativeSelect>
        </DialogField>
        {!hasAssignment ? (
          <p className="text-xs leading-6 text-[var(--warning-foreground)]">
            حداقل یک تیم یا مسئول باید انتخاب شود.
          </p>
        ) : null}
        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            className="rounded-xl"
            disabled={pending}
            onClick={onClose}
          >
            انصراف
          </Button>
          <Button
            type="submit"
            className="rounded-xl"
            disabled={pending || !hasAssignment}
          >
            {pending ? "در حال ذخیره..." : "ثبت واگذاری"}
          </Button>
        </div>
      </form>
    </ResponsiveModal>
  )
}

export function TransitionExecutionCaseDialog({
  item,
  targets,
  onClose,
  onDone,
}: {
  item: ExecutionCase
  targets: AvailableExecutionTransition[]
  onClose: () => void
  onDone?: (result: ExecutionCaseMutationResult) => void
}) {
  const transition = useTransitionExecutionCase(item.id)
  const [toStageId, setToStageId] = useState(targets[0]?.toStage.id ?? "")
  const [note, setNote] = useState("")
  const [completionSummary, setCompletionSummary] = useState("")
  const selected = targets.find((target) => target.toStage.id === toStageId)
  const missingChecklist = selected
    ? requiresChecklistCompletion(item, selected.toStage)
      ? requiredIncompleteChecklist(item.checklist)
      : 0
    : 0
  const pending = transition.isPending
  const noteMissing =
    Boolean(selected?.requiresNote) && !note.trim()
  const summaryMissing =
    Boolean(selected?.requiresCompletionSummary) && !completionSummary.trim()
  const blocked =
    !selected || pending || missingChecklist > 0 || noteMissing || summaryMissing

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (blocked || !selected) return
    try {
      const result = await transition.mutateAsync({
        expectedRevision: item.revision,
        toStageId: selected.toStage.id,
        note: note.trim() || undefined,
        completionSummary: selected.requiresCompletionSummary
          ? completionSummary.trim()
          : undefined,
      })
      toast.success(`پرونده به مرحله «${selected.toStage.name}» منتقل شد.`)
      onDone?.(result)
      onClose()
    } catch (error) {
      toast.error(getApiErrorMessage(error, "تغییر مرحله پرونده انجام نشد."))
    }
  }

  return (
    <ResponsiveModal
      open
      onClose={() => {
        if (!pending) onClose()
      }}
      icon={ArrowLeftRight}
      title="تغییر مرحله پرونده اجرایی"
      description={`مرحله فعلی: ${item.stage.name}`}
      size="md"
    >
      <form onSubmit={(event) => void submit(event)} className="grid gap-4">
        <DialogField
          label="مرحله مقصد"
          hint="فقط انتقال‌های مجاز همین پایپلاین نمایش داده می‌شوند."
        >
          <NativeSelect
            value={toStageId}
            disabled={pending}
            onChange={(event) => {
              setToStageId(event.target.value)
              setNote("")
              setCompletionSummary("")
            }}
            aria-label="مرحله مقصد"
          >
            {targets.map((target) => (
              <option key={target.toStage.id} value={target.toStage.id}>
                {target.toStage.name}
                {target.toStage.outcome === "COMPLETED"
                  ? " (تکمیل پرونده)"
                  : target.toStage.outcome === "CANCELLED"
                    ? " (لغو پرونده)"
                    : ""}
              </option>
            ))}
          </NativeSelect>
        </DialogField>

        {missingChecklist > 0 ? (
          <p className="rounded-xl border border-[var(--warning)]/20 bg-[var(--warning-light)] p-3 text-xs leading-6 text-[var(--app-text-secondary)]">
            برای این انتقال، {missingChecklist.toLocaleString("fa-IR")} آیتم
            الزامی چک‌لیست هنوز تکمیل نشده است. ابتدا آن‌ها را تکمیل کنید.
          </p>
        ) : null}

        <DialogField
          label={
            selected?.cancelsCase
              ? "دلیل لغو پرونده"
              : selected?.requiresNote
                ? "توضیح انتقال (الزامی)"
                : "توضیح انتقال (اختیاری)"
          }
        >
          <Textarea
            value={note}
            disabled={pending}
            onChange={(event) => setNote(event.target.value)}
            rows={3}
            className="rounded-xl"
            placeholder={
              selected?.cancelsCase
                ? "دلیل لغو پرونده را بنویسید"
                : "در صورت نیاز توضیحی برای ثبت در تاریخچه بنویسید"
            }
          />
        </DialogField>

        {selected?.requiresCompletionSummary ? (
          <DialogField label="گزارش تحویل نهایی (الزامی)">
            <Textarea
              value={completionSummary}
              disabled={pending}
              onChange={(event) => setCompletionSummary(event.target.value)}
              rows={3}
              className="rounded-xl"
              placeholder="خلاصه کار انجام‌شده، تست‌ها و تحویل به مشتری"
            />
          </DialogField>
        ) : null}

        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            className="rounded-xl"
            disabled={pending}
            onClick={onClose}
          >
            انصراف
          </Button>
          <Button
            type="submit"
            className="rounded-xl"
            disabled={blocked}
          >
            {pending ? "در حال انتقال..." : "انتقال به این مرحله"}
          </Button>
        </div>
      </form>
    </ResponsiveModal>
  )
}

export function ExecutionCaseStatusDialog({
  item,
  onClose,
}: {
  item: ExecutionCase
  onClose: () => void
}) {
  const change = useChangeExecutionCaseStatus(item.id)
  const targetStatus: "ACTIVE" | "ON_HOLD" =
    item.status === "ON_HOLD" ? "ACTIVE" : "ON_HOLD"
  const [reason, setReason] = useState("")
  const pending = change.isPending
  const suspended = targetStatus === "ON_HOLD"
  const disabled = pending || (suspended && !reason.trim())

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (disabled) return
    try {
      await change.mutateAsync({
        expectedRevision: item.revision,
        status: targetStatus,
        reason: reason.trim() || undefined,
      })
      toast.success(
        suspended ? "پرونده اجرایی متوقف شد." : "پرونده اجرایی دوباره فعال شد."
      )
      onClose()
    } catch (error) {
      toast.error(getApiErrorMessage(error, "تغییر وضعیت پرونده انجام نشد."))
    }
  }

  return (
    <ResponsiveModal
      open
      onClose={() => {
        if (!pending) onClose()
      }}
      icon={suspended ? PauseCircle : PlayCircle}
      title={suspended ? "توقف پرونده اجرایی" : "ادامه پرونده اجرایی"}
      description={
        suspended
          ? "در مدت توقف، امکان تغییر مرحله وجود ندارد؛ دلیل توقف در تاریخچه ثبت می‌شود."
          : "پرونده از حالت توقف خارج می‌شود و امکان ادامه مراحل فعال می‌شود."
      }
      size="sm"
    >
      <form onSubmit={(event) => void submit(event)} className="grid gap-4">
        <DialogField label={suspended ? "دلیل توقف (الزامی)" : "توضیح ادامه (اختیاری)"}>
          <Textarea
            value={reason}
            disabled={pending}
            onChange={(event) => setReason(event.target.value)}
            rows={3}
            className="rounded-xl"
            placeholder={suspended ? "مثلاً آماده‌نبودن محل یا انتظار تجهیزات" : "در صورت نیاز توضیحی بنویسید"}
          />
        </DialogField>
        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            className="rounded-xl"
            disabled={pending}
            onClick={onClose}
          >
            انصراف
          </Button>
          <Button type="submit" className="rounded-xl" disabled={disabled}>
            {pending
              ? "در حال ذخیره..."
              : suspended
                ? "ثبت توقف"
                : "ادامه پرونده"}
          </Button>
        </div>
      </form>
    </ResponsiveModal>
  )
}

const taskStatusLabels: Record<string, string> = {
  TODO: "برای انجام",
  IN_PROGRESS: "در حال انجام",
  DONE: "انجام‌شده",
  CANCELLED: "لغوشده",
}

export function LinkExecutionTaskDialog({
  item,
  linkedTaskIds = [],
  onClose,
}: {
  item: ExecutionCase
  linkedTaskIds?: string[]
  onClose: () => void
}) {
  const link = useLinkExecutionCaseTask(item.id)
  const [search, setSearch] = useState("")
  const [selectedTaskId, setSelectedTaskId] = useState("")
  const debouncedSearch = useDebouncedValue(search.trim(), 300)
  const tasksQuery = useTasks({
    page: 1,
    limit: 20,
    search: debouncedSearch || undefined,
    opportunityId: item.opportunityId,
  })
  const linkedSet = new Set(linkedTaskIds)
  const pending = link.isPending

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!selectedTaskId || pending) return
    try {
      await link.mutateAsync({
        expectedRevision: item.revision,
        taskId: selectedTaskId,
      })
      toast.success("تسک به پرونده متصل شد.")
      onClose()
    } catch (error) {
      toast.error(getApiErrorMessage(error, "اتصال تسک انجام نشد."))
    }
  }

  return (
    <ResponsiveModal
      open
      onClose={() => {
        if (!pending) onClose()
      }}
      icon={Link2}
      title="اتصال تسک به پرونده"
      description="فقط تسک‌های قابل‌مشاهده در دسترس شما نمایش داده می‌شوند."
      size="md"
    >
      <form onSubmit={(event) => void submit(event)} className="grid gap-4">
        <Input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="جستجو در تسک‌های این فرصت..."
          aria-label="جستجوی تسک"
          className="h-11 rounded-xl"
        />
        <div className="max-h-72 overflow-y-auto rounded-xl border border-[var(--app-divider)] p-2">
          {tasksQuery.isLoading ? (
            <LoadingState rows={2} />
          ) : tasksQuery.isError ? (
            <ErrorState
              title="دریافت تسک‌ها انجام نشد"
              description="دسترسی یا اتصال خود را بررسی کنید."
              retryLabel="تلاش دوباره"
              onRetry={() => void tasksQuery.refetch()}
            />
          ) : tasksQuery.data?.data.length ? (
            <div className="grid gap-1.5">
              {tasksQuery.data.data.map((task) => {
                const alreadyLinked = linkedSet.has(task.id)
                const selected = selectedTaskId === task.id
                return (
                  <Button
                    key={task.id}
                    type="button"
                    variant={selected ? "default" : "ghost"}
                    className="h-auto min-h-11 w-full justify-between gap-3 rounded-xl px-3 py-2 text-start"
                    disabled={pending || alreadyLinked}
                    onClick={() => setSelectedTaskId(task.id)}
                    aria-pressed={selected}
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-xs font-bold">
                        {task.title}
                      </span>
                      <span className="mt-0.5 block text-[0.6875rem] opacity-75">
                        {task.dueAt
                          ? `موعد: ${formatJalaliDate(task.dueAt) || "—"}`
                          : "بدون موعد"}
                      </span>
                    </span>
                    <StatusBadge tone={task.status === "DONE" ? "success" : "neutral"} size="xs">
                      {alreadyLinked
                        ? "متصل شده"
                        : taskStatusLabels[task.status] || task.status}
                    </StatusBadge>
                  </Button>
                )
              })}
            </div>
          ) : (
            <EmptyState
              icon={Link2}
              title="تسکی پیدا نشد"
              description="برای این فرصت یا عبارت جستجو تسکی در دسترس نیست."
            />
          )}
        </div>
        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            className="rounded-xl"
            disabled={pending}
            onClick={onClose}
          >
            انصراف
          </Button>
          <Button
            type="submit"
            className="rounded-xl"
            disabled={pending || !selectedTaskId}
          >
            {pending ? "در حال اتصال..." : "اتصال تسک"}
          </Button>
        </div>
      </form>
    </ResponsiveModal>
  )
}


