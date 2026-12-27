import { GitBranch, Pencil, Plus, Waypoints } from "lucide-react"
import { useState, type FormEvent, type ReactNode } from "react"
import { toast } from "sonner"

import { FormActions } from "@/components/shared/FormActions"
import { ResponsiveModal } from "@/components/shared/ResponsiveModal"
import { getApiErrorMessage } from "@/lib/apiResponse"
import { Button } from "@workspace/ui/components/button"
import { Checkbox } from "@workspace/ui/components/checkbox"
import { Input } from "@workspace/ui/components/input"
import { Label } from "@workspace/ui/components/label"
import { NativeSelect } from "@workspace/ui/components/native-select"
import { Textarea } from "@workspace/ui/components/textarea"

import {
  useCreateExecutionPipeline,
  useCreateExecutionStage,
  useExecutionTeamOptions,
  useSaveExecutionTransition,
  useUpdateExecutionPipeline,
  useUpdateExecutionStage,
} from "../hooks"
import type {
  CreateExecutionStagePayload,
  ExecutionPipeline,
  ExecutionStage,
  ExecutionStageOutcome,
  UpdateExecutionPipelinePayload,
  UpdateExecutionStagePayload,
} from "../types"
import {
  normalizeExecutionCodeInput,
  normalizeIntegerInput,
} from "../utils"

function Field({
  label,
  hint,
  error,
  children,
  className = "",
}: {
  label: ReactNode
  hint?: ReactNode
  error?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <div className={`grid min-w-0 gap-1.5 ${className}`}>
      <Label>{label}</Label>
      {children}
      {hint ? (
        <p className="text-[0.6875rem] leading-5 text-[var(--app-text-secondary)]">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p className="text-[0.6875rem] text-[var(--destructive-foreground)]" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  )
}

export function CreateExecutionPipelineDialog({
  canAssign,
  onClose,
  onCreated,
}: {
  canAssign: boolean
  onClose: () => void
  onCreated?: (pipeline: ExecutionPipeline) => void
}) {
  const create = useCreateExecutionPipeline()
  const teamsQuery = useExecutionTeamOptions(canAssign)
  const [code, setCode] = useState("")
  const [name, setName] = useState("")
  const [description, setDescription] = useState("")
  const [defaultTeamId, setDefaultTeamId] = useState("")
  const [attempted, setAttempted] = useState(false)
  const pending = create.isPending
  const codeInvalid = !/^[A-Za-z][A-Za-z0-9_-]{0,79}$/.test(code.trim())
  const nameInvalid = !name.trim()
  const codeError =
    codeInvalid && (attempted || code.trim().length > 0)
      ? "کد باید با حرف انگلیسی شروع شود و فقط شامل حروف، رقم، _ یا - باشد."
      : undefined
  const nameError =
    attempted && nameInvalid ? "نام پایپلاین الزامی است." : undefined

  async function submit(event: FormEvent) {
    event.preventDefault()
    setAttempted(true)
    if (codeInvalid || nameInvalid || pending) return
    try {
      const created = await create.mutateAsync({
        code: code.trim().toUpperCase(),
        name: name.trim(),
        description: description.trim() || undefined,
        ...(canAssign && defaultTeamId ? { defaultTeamId } : {}),
      })
      toast.success("پایپلاین اجرایی ایجاد شد و در حالت غیرفعال قرار دارد.")
      onCreated?.(created)
      onClose()
    } catch (error) {
      toast.error(getApiErrorMessage(error, "ایجاد پایپلاین اجرایی انجام نشد."))
    }
  }

  return (
    <ResponsiveModal
      open
      onClose={() => {
        if (!pending) onClose()
      }}
      icon={Plus}
      title="ایجاد پایپلاین اجرایی"
      description="پایپلاین جدید ابتدا غیرفعال است؛ پس از تعریف مراحل و مسیرها آن را فعال کنید."
      size="md"
    >
      <form onSubmit={(event) => void submit(event)} className="grid gap-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="کد پایپلاین" hint="مثلاً INSTALLATION یا MAINTENANCE" error={codeError}>
            <Input
              value={code}
              dir="ltr"
              disabled={pending}
              onChange={(event) =>
                setCode(normalizeExecutionCodeInput(event.target.value))
              }
              placeholder="INSTALLATION"
              className="h-11 rounded-xl text-start"
              aria-invalid={Boolean(codeError)}
            />
          </Field>
          <Field label="نام پایپلاین" error={nameError}>
            <Input
              value={name}
              disabled={pending}
              onChange={(event) => setName(event.target.value)}
              placeholder="نصب و راه‌اندازی"
              className="h-11 rounded-xl"
              aria-invalid={Boolean(nameError)}
            />
          </Field>
        </div>
        <Field label="توضیحات">
          <Textarea
            value={description}
            disabled={pending}
            onChange={(event) => setDescription(event.target.value)}
            rows={3}
            className="rounded-xl"
            placeholder="کاربرد و محدوده این پایپلاین اجرایی"
          />
        </Field>
        {canAssign ? (
          <Field label="تیم پیش‌فرض (اختیاری)">
            <NativeSelect
              value={defaultTeamId}
              disabled={pending || teamsQuery.isLoading}
              onChange={(event) => setDefaultTeamId(event.target.value)}
              aria-label="تیم پیش‌فرض"
            >
              <option value="">بدون تیم پیش‌فرض</option>
              {(teamsQuery.data?.data ?? []).map((team) => (
                <option key={team.id} value={team.id}>
                  {team.name}
                </option>
              ))}
            </NativeSelect>
          </Field>
        ) : null}
        <FormActions
          onCancel={onClose}
          pending={pending}
          disabled={!code.trim() || !name.trim()}
          submitLabel="ایجاد پایپلاین"
        />
      </form>
    </ResponsiveModal>
  )
}

export function EditExecutionPipelineDialog({
  pipeline,
  canAssign,
  onClose,
}: {
  pipeline: ExecutionPipeline
  canAssign: boolean
  onClose: () => void
}) {
  const update = useUpdateExecutionPipeline()
  const teamsQuery = useExecutionTeamOptions(canAssign)
  const [name, setName] = useState(pipeline.name)
  const [description, setDescription] = useState(pipeline.description ?? "")
  const [defaultTeamId, setDefaultTeamId] = useState(pipeline.defaultTeamId ?? "")
  const [attempted, setAttempted] = useState(false)
  const pending = update.isPending
  const nameInvalid = !name.trim()
  const nameError =
    attempted && nameInvalid ? "نام پایپلاین الزامی است." : undefined

  async function submit(event: FormEvent) {
    event.preventDefault()
    setAttempted(true)
    if (nameInvalid || pending) return
    const payload: UpdateExecutionPipelinePayload = {
      expectedRevision: pipeline.revision,
      name: name.trim(),
      description: description.trim() || null,
      ...(canAssign ? { defaultTeamId: defaultTeamId || null } : {}),
    }
    try {
      await update.mutateAsync({ id: pipeline.id, payload })
      toast.success("اطلاعات پایپلاین اجرایی به‌روزرسانی شد.")
      onClose()
    } catch (error) {
      toast.error(getApiErrorMessage(error, "به‌روزرسانی پایپلاین انجام نشد."))
    }
  }

  return (
    <ResponsiveModal
      open
      onClose={() => {
        if (!pending) onClose()
      }}
      icon={Pencil}
      title="ویرایش پایپلاین اجرایی"
      description={`${pipeline.name} · ${pipeline.code}`}
      size="md"
    >
      <form onSubmit={(event) => void submit(event)} className="grid gap-4">
        <Field label="نام پایپلاین" error={nameError}>
          <Input
            value={name}
            disabled={pending}
            onChange={(event) => setName(event.target.value)}
            className="h-11 rounded-xl"
            aria-invalid={Boolean(nameError)}
          />
        </Field>
        <Field label="توضیحات">
          <Textarea
            value={description}
            disabled={pending}
            onChange={(event) => setDescription(event.target.value)}
            rows={3}
            className="rounded-xl"
          />
        </Field>
        {canAssign ? (
          <Field label="تیم پیش‌فرض">
            <NativeSelect
              value={defaultTeamId}
              disabled={pending || teamsQuery.isLoading}
              onChange={(event) => setDefaultTeamId(event.target.value)}
              aria-label="تیم پیش‌فرض"
            >
              <option value="">بدون تیم پیش‌فرض</option>
              {(teamsQuery.data?.data ?? []).map((team) => (
                <option key={team.id} value={team.id}>
                  {team.name}
                </option>
              ))}
            </NativeSelect>
          </Field>
        ) : null}
        <FormActions
          onCancel={onClose}
          pending={pending}
          disabled={!name.trim()}
        />
      </form>
    </ResponsiveModal>
  )
}

export function ExecutionStageFormDialog({
  pipeline,
  stage,
  onClose,
}: {
  pipeline: ExecutionPipeline
  stage?: ExecutionStage
  onClose: () => void
}) {
  const create = useCreateExecutionStage(pipeline.id)
  const update = useUpdateExecutionStage(pipeline.id)
  const editing = Boolean(stage)
  const [code, setCode] = useState(stage?.code ?? "")
  const [name, setName] = useState(stage?.name ?? "")
  const [description, setDescription] = useState(stage?.description ?? "")
  const [color, setColor] = useState(stage?.color ?? "")
  const [sortOrder, setSortOrder] = useState(
    String(stage?.sortOrder ?? pipeline.stages.length)
  )
  const [isInitial, setIsInitial] = useState(stage?.isInitial ?? false)
  const [isActive, setIsActive] = useState(stage?.isActive ?? true)
  const [outcome, setOutcome] = useState<ExecutionStageOutcome | "">(
    stage?.outcome ?? ""
  )
  const [maxDurationDays, setMaxDurationDays] = useState(
    stage?.maxDurationDays == null ? "" : String(stage.maxDurationDays)
  )
  const [requireChecklist, setRequireChecklist] = useState(
    stage?.requireChecklist ?? false
  )
  const [attempted, setAttempted] = useState(false)
  const pending = create.isPending || update.isPending

  const codeInvalid =
    !editing && !/^[A-Za-z][A-Za-z0-9_-]{0,79}$/.test(code.trim())
  const nameInvalid = !name.trim()
  const sortInvalid =
    !/^\d+$/.test(sortOrder.trim()) || Number(sortOrder) < 0
  const durationInvalid =
    maxDurationDays.trim() !== "" &&
    (!/^\d+$/.test(maxDurationDays.trim()) || Number(maxDurationDays) < 1)
  const initialOutcomeInvalid = isInitial && Boolean(outcome)
  const initialActiveInvalid = isInitial && !isActive
  const codeError =
    codeInvalid && (attempted || code.trim().length > 0)
      ? "کد باید با حرف انگلیسی شروع شود و فقط شامل حروف، رقم، _ یا - باشد."
      : undefined
  const nameError =
    attempted && nameInvalid ? "نام مرحله الزامی است." : undefined
  const sortError =
    attempted && sortInvalid
      ? "ترتیب نمایش باید عدد صحیح نامنفی باشد."
      : undefined
  const durationError =
    attempted && durationInvalid
      ? "مدت مجاز باید عدد صحیح مثبت باشد."
      : undefined
  const initialOutcomeError = initialOutcomeInvalid
    ? "مرحله آغازین نمی‌تواند مرحله پایانی باشد."
    : undefined
  const initialActiveError = initialActiveInvalid
    ? "مرحله آغازین باید فعال باشد."
    : undefined
  const invalid =
    codeInvalid ||
    nameInvalid ||
    sortInvalid ||
    durationInvalid ||
    initialOutcomeInvalid ||
    initialActiveInvalid

  async function submit(event: FormEvent) {
    event.preventDefault()
    setAttempted(true)
    if (invalid || pending) return
    const common = {
      expectedRevision: pipeline.revision,
      name: name.trim(),
      description: description.trim() || null,
      color: color.trim() || null,
      sortOrder: Number(sortOrder),
      isInitial,
      outcome: outcome === "" ? null : outcome,
      maxDurationDays: maxDurationDays.trim()
        ? Number(maxDurationDays)
        : null,
      requireChecklist,
    }
    try {
      if (stage) {
        const payload: UpdateExecutionStagePayload = {
          ...common,
          isActive,
        }
        await update.mutateAsync({ stageId: stage.id, payload })
        toast.success("مرحله اجرایی به‌روزرسانی شد.")
      } else {
        const payload: CreateExecutionStagePayload = {
          ...common,
          code: code.trim().toUpperCase(),
        }
        await create.mutateAsync(payload)
        toast.success("مرحله اجرایی اضافه شد.")
      }
      onClose()
    } catch (error) {
      toast.error(
        getApiErrorMessage(
          error,
          editing ? "به‌روزرسانی مرحله انجام نشد." : "افزودن مرحله انجام نشد."
        )
      )
    }
  }

  return (
    <ResponsiveModal
      open
      onClose={() => {
        if (!pending) onClose()
      }}
      icon={GitBranch}
      title={editing ? "ویرایش مرحله اجرایی" : "افزودن مرحله اجرایی"}
      description={`پایپلاین: ${pipeline.name}`}
      size="md"
    >
      <form onSubmit={(event) => void submit(event)} className="grid gap-4">
        <div className="grid gap-4 sm:grid-cols-2">
          {!editing ? (
            <Field label="کد مرحله" hint="مثلاً PLANNING یا INSTALLATION" error={codeError}>
              <Input
                value={code}
                dir="ltr"
                disabled={pending}
                onChange={(event) =>
                  setCode(normalizeExecutionCodeInput(event.target.value))
                }
                placeholder="PREPARATION"
                className="h-11 rounded-xl text-start"
              />
            </Field>
          ) : (
            <Field label="کد مرحله">
              <Input
                value={stage?.code ?? ""}
                dir="ltr"
                disabled
                className="h-11 rounded-xl text-start"
              />
            </Field>
          )}
          <Field label="نام مرحله" error={nameError}>
            <Input
              value={name}
              disabled={pending}
              onChange={(event) => setName(event.target.value)}
              placeholder="آماده‌سازی و هماهنگی"
              className="h-11 rounded-xl"
            />
          </Field>
          <Field label="ترتیب نمایش" error={sortError}>
            <Input
              value={sortOrder}
              inputMode="numeric"
              disabled={pending}
              onChange={(event) =>
                setSortOrder(normalizeIntegerInput(event.target.value))
              }
              className="h-11 rounded-xl"
            />
          </Field>
          <Field
            label="نوع پایان مرحله"
            hint="مرحله تکمیل یا لغو، پرونده را می‌بندد و نیاز به مجوز بستن دارد."
            error={initialOutcomeError}
          >
            <NativeSelect
              value={outcome}
              disabled={pending || isInitial}
              onChange={(event) =>
                setOutcome(event.target.value as ExecutionStageOutcome | "")
              }
              aria-label="نوع پایان مرحله"
            >
              <option value="">مرحله عادی</option>
              <option value="COMPLETED">تکمیل موفق پرونده</option>
              <option value="CANCELLED">لغو پرونده</option>
            </NativeSelect>
          </Field>
          <Field label="حداکثر مدت مجاز (روز)" error={durationError}>
            <Input
              value={maxDurationDays}
              inputMode="numeric"
              disabled={pending}
              onChange={(event) =>
                setMaxDurationDays(normalizeIntegerInput(event.target.value))
              }
              placeholder="اختیاری"
              className="h-11 rounded-xl"
            />
          </Field>
          <Field label="رنگ مرحله" hint="اختیاری؛ مقدار شش‌رقمی رنگ با # مانند #rrggbb">
            <Input
              value={color}
              dir="ltr"
              disabled={pending}
              onChange={(event) => setColor(event.target.value)}
              placeholder="#rrggbb"
              className="h-11 rounded-xl text-start"
            />
          </Field>
        </div>
        <Field label="توضیحات">
          <Textarea
            value={description}
            disabled={pending}
            onChange={(event) => setDescription(event.target.value)}
            rows={3}
            className="rounded-xl"
          />
        </Field>
        <div className="flex flex-wrap gap-4 rounded-xl border border-[var(--app-divider)] bg-[var(--app-background)]/55 p-3">
          <label className="flex cursor-pointer items-center gap-2 text-xs">
            <Checkbox
              checked={isInitial}
              disabled={pending}
              onChange={(event) => setIsInitial(event.target.checked)}
            />
            مرحله آغازین
          </label>
          {editing ? (
            <label className="flex cursor-pointer items-center gap-2 text-xs">
              <Checkbox
                checked={isActive}
                disabled={pending}
                onChange={(event) => setIsActive(event.target.checked)}
              />
              فعال
            </label>
          ) : null}
          <label className="flex cursor-pointer items-center gap-2 text-xs">
            <Checkbox
              checked={requireChecklist}
              disabled={pending}
              onChange={(event) => setRequireChecklist(event.target.checked)}
            />
            تکمیل چک‌لیست برای خروج الزامی باشد
          </label>
        </div>
        {initialActiveError ? (
          <p className="text-xs text-[var(--destructive-foreground)]" role="alert">
            {initialActiveError}
          </p>
        ) : null}
        {editing ? null : (
          <p className="text-[0.6875rem] leading-5 text-[var(--app-text-secondary)]">
            مرحله جدید به‌صورت فعال ساخته می‌شود؛ برای غیرفعال‌سازی بعداً آن را
            ویرایش کنید.
          </p>
        )}
        <FormActions
          onCancel={onClose}
          pending={pending}
          disabled={invalid}
        />
      </form>
    </ResponsiveModal>
  )
}

export function ExecutionTransitionFormDialog({
  pipeline,
  onClose,
}: {
  pipeline: ExecutionPipeline
  onClose: () => void
}) {
  const save = useSaveExecutionTransition(pipeline.id)
  const fromStages = pipeline.stages.filter(
    (stage) => stage.isActive && !stage.outcome
  )
  const firstFromStageId = fromStages[0]?.id ?? ""
  const firstDestinationId =
    pipeline.stages.find(
      (stage) => stage.isActive && stage.id !== firstFromStageId
    )?.id ?? ""
  const [fromStageId, setFromStageId] = useState(firstFromStageId)
  const [toStageId, setToStageId] = useState(firstDestinationId)
  const [isActive, setIsActive] = useState(true)
  const [requireNote, setRequireNote] = useState(false)
  const toStages = pipeline.stages.filter(
    (stage) => stage.isActive && stage.id !== fromStageId
  )
  const pending = save.isPending
  const invalid = !fromStageId || !toStageId || fromStageId === toStageId

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (invalid || pending) return
    try {
      await save.mutateAsync({
        expectedRevision: pipeline.revision,
        fromStageId,
        toStageId,
        isActive,
        requireNote,
      })
      toast.success("مسیر انتقال ذخیره شد.")
      onClose()
    } catch (error) {
      toast.error(getApiErrorMessage(error, "ذخیره مسیر انتقال انجام نشد."))
    }
  }

  return (
    <ResponsiveModal
      open
      onClose={() => {
        if (!pending) onClose()
      }}
      icon={Waypoints}
      title="افزودن یا ویرایش مسیر انتقال"
      description={`پایپلاین: ${pipeline.name}`}
      size="sm"
    >
      <form onSubmit={(event) => void submit(event)} className="grid gap-4">
        <Field label="از مرحله">
          <NativeSelect
            value={fromStageId}
            disabled={pending}
            onChange={(event) => {
              const nextFrom = event.target.value
              setFromStageId(nextFrom)
              if (toStageId === nextFrom) {
                const nextDestination = pipeline.stages.find(
                  (stage) => stage.isActive && stage.id !== nextFrom
                )?.id
                setToStageId(nextDestination ?? "")
              }
            }}
            aria-label="از مرحله"
          >
            <option value="">انتخاب مرحله مبدأ</option>
            {fromStages.map((stage) => (
              <option key={stage.id} value={stage.id}>
                {stage.name}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field
          label="به مرحله"
          hint={
            !fromStages.length || !pipeline.stages.some((stage) => stage.isActive && stage.id !== fromStageId)
              ? "برای تعریف مسیر، حداقل دو مرحله فعال لازم است."
              : undefined
          }
        >
          <NativeSelect
            value={toStageId}
            disabled={pending || !toStages.length}
            onChange={(event) => setToStageId(event.target.value)}
            aria-label="به مرحله"
          >
            <option value="">
              {toStages.length ? "انتخاب مرحله مقصد" : "مرحله مقصدی موجود نیست"}
            </option>
            {toStages.map((stage) => (
              <option key={stage.id} value={stage.id}>
                {stage.name}
                {stage.outcome === "COMPLETED"
                  ? " (تکمیل پرونده)"
                  : stage.outcome === "CANCELLED"
                    ? " (لغو پرونده)"
                    : ""}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <div className="flex flex-wrap gap-4 rounded-xl border border-[var(--app-divider)] bg-[var(--app-background)]/55 p-3">
          <label className="flex cursor-pointer items-center gap-2 text-xs">
            <Checkbox
              checked={isActive}
              disabled={pending}
              onChange={(event) => setIsActive(event.target.checked)}
            />
            مسیر فعال
          </label>
          <label className="flex cursor-pointer items-center gap-2 text-xs">
            <Checkbox
              checked={requireNote}
              disabled={pending}
              onChange={(event) => setRequireNote(event.target.checked)}
            />
            ثبت توضیح برای این انتقال الزامی باشد
          </label>
        </div>

        <p className="text-[0.6875rem] leading-5 text-[var(--app-text-secondary)]">
          اگر این مسیر قبلاً تعریف شده باشد، تنظیمات آن به‌روزرسانی می‌شود.
        </p>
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
          <Button type="submit" className="rounded-xl" disabled={invalid || pending}>
            {pending ? "در حال ذخیره..." : "ذخیره مسیر"}
          </Button>
        </div>
      </form>
    </ResponsiveModal>
  )
}
