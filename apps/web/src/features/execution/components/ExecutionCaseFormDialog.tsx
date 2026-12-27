import { Loader2, Pencil, Plus } from "lucide-react"
import { useState, type FormEvent, type ReactNode } from "react"
import { toast } from "sonner"

import { PersianDatePicker } from "@/components/shared/date"
import { FormActions } from "@/components/shared/FormActions"
import { ResponsiveModal } from "@/components/shared/ResponsiveModal"
import { getApiErrorMessage } from "@/lib/apiResponse"
import { fromApiDate, toApiDate } from "@/lib/date/jalali"
import { Button } from "@workspace/ui/components/button"
import { Input } from "@workspace/ui/components/input"
import { Label } from "@workspace/ui/components/label"
import { NativeSelect } from "@workspace/ui/components/native-select"
import { Textarea } from "@workspace/ui/components/textarea"

import {
  useCreateExecutionCase,
  useExecutionOwnerOptions,
  useExecutionPipelines,
  useExecutionTeamOptions,
  useUpdateExecutionCase,
} from "../hooks"
import type {
  CreateExecutionCasePayload,
  ExecutionCase,
  ExecutionPriority,
  UpdateExecutionCasePayload,
} from "../types"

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

function DateField({
  label,
  value,
  onChange,
  disabled = false,
}: {
  label: string
  value?: Date
  onChange: (value?: Date) => void
  disabled?: boolean
}) {
  return (
    <Field label={label}>
      <div className="flex min-w-0 items-center gap-2">
        <div className="min-w-0 flex-1">
          <PersianDatePicker
            value={value}
            onChange={onChange}
            disabled={disabled}
            ariaLabel={label}
          />
        </div>
        {value ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="shrink-0 rounded-lg"
            onClick={() => onChange(undefined)}
            disabled={disabled}
          >
            پاک کردن
          </Button>
        ) : null}
      </div>
    </Field>
  )
}

const priorityOptions: Array<{ value: ExecutionPriority; label: string }> = [
  { value: "LOW", label: "کم" },
  { value: "MEDIUM", label: "متوسط" },
  { value: "HIGH", label: "زیاد" },
  { value: "STRATEGIC", label: "راهبردی" },
]

function CaseFormFields({
  title,
  setTitle,
  description,
  setDescription,
  scopeOfWork,
  setScopeOfWork,
  location,
  setLocation,
  customerContact,
  setCustomerContact,
  priority,
  setPriority,
  plannedStartAt,
  setPlannedStartAt,
  dueAt,
  setDueAt,
  disabled = false,
  titleError,
  dateError,
  children,
}: {
  title: string
  setTitle: (value: string) => void
  description: string
  setDescription: (value: string) => void
  scopeOfWork: string
  setScopeOfWork: (value: string) => void
  location: string
  setLocation: (value: string) => void
  customerContact: string
  setCustomerContact: (value: string) => void
  priority: ExecutionPriority
  setPriority: (value: ExecutionPriority) => void
  plannedStartAt?: Date
  setPlannedStartAt: (value?: Date) => void
  dueAt?: Date
  setDueAt: (value?: Date) => void
  disabled?: boolean
  titleError?: string
  dateError?: string
  children?: ReactNode
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {children}
      <Field label="عنوان پرونده" error={titleError} className="sm:col-span-2">
        <Input
          value={title}
          disabled={disabled}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="مثلاً نصب و راه‌اندازی شعبه مرکزی"
          className="h-11 rounded-xl"
          aria-invalid={Boolean(titleError)}
        />
      </Field>
      <Field label="توضیحات" className="sm:col-span-2">
        <Textarea
          value={description}
          disabled={disabled}
          onChange={(event) => setDescription(event.target.value)}
          rows={2}
          className="rounded-xl"
          placeholder="توضیح کوتاه در مورد پرونده"
        />
      </Field>
      <Field label="محدوده کار" className="sm:col-span-2">
        <Textarea
          value={scopeOfWork}
          disabled={disabled}
          onChange={(event) => setScopeOfWork(event.target.value)}
          rows={3}
          className="rounded-xl"
          placeholder="تعهدات و کارهایی که باید انجام شود"
        />
      </Field>
      <Field label="محل اجرا / شعبه">
        <Input
          value={location}
          disabled={disabled}
          onChange={(event) => setLocation(event.target.value)}
          className="h-11 rounded-xl"
          placeholder="آدرس یا نام شعبه"
        />
      </Field>
      <Field label="رابط مشتری">
        <Input
          value={customerContact}
          disabled={disabled}
          onChange={(event) => setCustomerContact(event.target.value)}
          className="h-11 rounded-xl"
          placeholder="نام و اطلاعات تماس رابط مشتری"
        />
      </Field>
      <Field label="اولویت">
        <NativeSelect
          value={priority}
          disabled={disabled}
          onChange={(event) => setPriority(event.target.value as ExecutionPriority)}
          aria-label="اولویت"
        >
          {priorityOptions.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </NativeSelect>
      </Field>
      <div className="hidden sm:block" />
      <DateField
        label="شروع برنامه‌ریزی‌شده"
        value={plannedStartAt}
        onChange={setPlannedStartAt}
        disabled={disabled}
      />
      <DateField
        label="موعد تحویل"
        value={dueAt}
        onChange={setDueAt}
        disabled={disabled}
      />
      {dateError ? (
        <p className="text-[0.6875rem] text-[var(--destructive-foreground)] sm:col-span-2" role="alert">
          {dateError}
        </p>
      ) : null}
    </div>
  )
}

export function CreateExecutionCaseDialog({
  opportunity,
  canAssign,
  canViewPipelines,
  onClose,
  onCreated,
}: {
  opportunity: { id: string; title: string }
  canAssign: boolean
  canViewPipelines: boolean
  onClose: () => void
  onCreated?: (result: ExecutionCase) => void
}) {
  const create = useCreateExecutionCase()
  const pipelinesQuery = useExecutionPipelines(
    { page: 1, limit: 100 },
    canViewPipelines
  )
  const pipelines = (pipelinesQuery.data?.data ?? []).filter(
    (pipeline) => pipeline.isActive
  )
  const teamsQuery = useExecutionTeamOptions(canAssign)
  const [pipelineId, setPipelineId] = useState("")
  const [teamId, setTeamId] = useState("")
  const [ownerId, setOwnerId] = useState("")
  const ownersQuery = useExecutionOwnerOptions(
    teamId || undefined,
    canAssign,
    ""
  )
  const [title, setTitle] = useState("")
  const [description, setDescription] = useState("")
  const [scopeOfWork, setScopeOfWork] = useState("")
  const [location, setLocation] = useState("")
  const [customerContact, setCustomerContact] = useState("")
  const [priority, setPriority] = useState<ExecutionPriority>("MEDIUM")
  const [plannedStartAt, setPlannedStartAt] = useState<Date | undefined>()
  const [dueAt, setDueAt] = useState<Date | undefined>()
  const [attempted, setAttempted] = useState(false)
  const effectivePipelineId =
    pipelineId || pipelines[0]?.id || ""
  const selectedPipeline = pipelines.find(
    (pipeline) => pipeline.id === effectivePipelineId
  )
  const dateError =
    plannedStartAt && dueAt && plannedStartAt.getTime() > dueAt.getTime()
      ? "موعد تحویل نباید قبل از تاریخ شروع باشد."
      : undefined
  const titleError =
    attempted && !title.trim() ? "عنوان پرونده الزامی است." : undefined
  const pending = create.isPending

  async function submit(event: FormEvent) {
    event.preventDefault()
    setAttempted(true)
    if (!title.trim() || !effectivePipelineId || dateError || pending) return
    const payload: CreateExecutionCasePayload = {
      opportunityId: opportunity.id,
      pipelineId: effectivePipelineId,
      title: title.trim(),
      description: description.trim() || undefined,
      scopeOfWork: scopeOfWork.trim() || undefined,
      location: location.trim() || undefined,
      customerContact: customerContact.trim() || undefined,
      priority,
      plannedStartAt: toApiDate(plannedStartAt) ?? undefined,
      dueAt: toApiDate(dueAt) ?? undefined,
      ...(canAssign && teamId ? { teamId } : {}),
      ...(canAssign && ownerId ? { ownerId } : {}),
    }
    try {
      const created = await create.mutateAsync(payload)
      toast.success("پرونده اجرایی ایجاد شد.")
      if ("title" in created) onCreated?.(created)
      onClose()
    } catch (error) {
      toast.error(getApiErrorMessage(error, "ایجاد پرونده اجرایی انجام نشد."))
    }
  }

  return (
    <ResponsiveModal
      open
      onClose={() => {
        if (!pending) onClose()
      }}
      icon={Plus}
      title="ایجاد پرونده اجرایی"
      description={`پرونده جدید برای فرصت «${opportunity.title}»`}
      size="lg"
    >
      <form onSubmit={(event) => void submit(event)} className="grid gap-5">
        {pipelinesQuery.isError ? (
          <p className="rounded-xl border border-[var(--destructive)]/20 bg-[var(--destructive-soft)] p-3 text-xs text-[var(--destructive-foreground)]">
            دریافت پایپلاین‌های اجرایی انجام نشد؛ دوباره تلاش کنید.
          </p>
        ) : null}
        {!pipelinesQuery.isLoading && canViewPipelines && !pipelines.length ? (
          <p className="rounded-xl border border-[var(--warning)]/20 bg-[var(--warning-light)] p-3 text-xs leading-6 text-[var(--app-text-secondary)]">
            هنوز پایپلاین اجرایی فعالی تعریف نشده است. ابتدا از بخش «پایپلاین‌های
            اجرایی» یک پایپلاین بسازید و آن را فعال کنید.
          </p>
        ) : null}
        <CaseFormFields
          title={title}
          setTitle={setTitle}
          description={description}
          setDescription={setDescription}
          scopeOfWork={scopeOfWork}
          setScopeOfWork={setScopeOfWork}
          location={location}
          setLocation={setLocation}
          customerContact={customerContact}
          setCustomerContact={setCustomerContact}
          priority={priority}
          setPriority={setPriority}
          plannedStartAt={plannedStartAt}
          setPlannedStartAt={setPlannedStartAt}
          dueAt={dueAt}
          setDueAt={setDueAt}
          disabled={pending}
          titleError={titleError}
          dateError={dateError}
        >
          <Field
            label="پایپلاین اجرایی"
            hint={
              selectedPipeline?.defaultTeam
                ? `تیم پیش‌فرض پایپلاین: ${selectedPipeline.defaultTeam.name}`
                : "در صورت انتخاب نکردن تیم، تیم پیش‌فرض پایپلاین اعمال می‌شود."
            }
            className="sm:col-span-2"
          >
            <NativeSelect
              value={effectivePipelineId}
              disabled={pending || pipelinesQuery.isLoading || !pipelines.length}
              onChange={(event) => setPipelineId(event.target.value)}
              aria-label="پایپلاین اجرایی"
            >
              <option value="">
                {pipelinesQuery.isLoading
                  ? "در حال دریافت پایپلاین‌ها..."
                  : "انتخاب پایپلاین"}
              </option>
              {pipelines.map((pipeline) => (
                <option key={pipeline.id} value={pipeline.id}>
                  {pipeline.name} ({pipeline.code})
                </option>
              ))}
            </NativeSelect>
          </Field>
          {canAssign ? (
            <>
              <Field
                label="تیم مسئول (اختیاری)"
                hint="اگر تیم را خالی بگذارید، تیم پیش‌فرض پایپلاین یا واگذاری به خودتان اعمال می‌شود."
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
                  <option value="">تیم پیش‌فرض پایپلاین</option>
                  {(teamsQuery.data?.data ?? []).map((team) => (
                    <option key={team.id} value={team.id}>
                      {team.name}
                    </option>
                  ))}
                </NativeSelect>
              </Field>
              <Field
                label="مسئول پرونده (اختیاری)"
                hint="مسئول باید کاربر داخلی فعال و در صورت انتخاب تیم، عضو همان تیم باشد."
              >
                <NativeSelect
                  value={ownerId}
                  disabled={pending || ownersQuery.isLoading}
                  onChange={(event) => setOwnerId(event.target.value)}
                  aria-label="مسئول پرونده"
                >
                  <option value="">پیش‌فرض سیستم</option>
                  {(ownersQuery.data?.data ?? []).map((owner) => (
                    <option key={owner.id} value={owner.id}>
                      {owner.fullName}
                    </option>
                  ))}
                </NativeSelect>
              </Field>
            </>
          ) : null}
        </CaseFormFields>
        <FormActions
          onCancel={onClose}
          pending={pending}
          disabled={
            !title.trim() ||
            !effectivePipelineId ||
            Boolean(dateError) ||
            pipelinesQuery.isLoading
          }
          submitLabel="ایجاد پرونده"
        />
        {pending ? (
          <p className="flex items-center gap-1.5 text-xs text-[var(--app-text-secondary)]">
            <Loader2 className="size-3.5 animate-spin" />
            در حال ثبت پرونده...
          </p>
        ) : null}
      </form>
    </ResponsiveModal>
  )
}

export function EditExecutionCaseDialog({
  item,
  onClose,
}: {
  item: ExecutionCase
  onClose: () => void
}) {
  const update = useUpdateExecutionCase(item.id)
  const [title, setTitle] = useState(item.title)
  const [description, setDescription] = useState(item.description ?? "")
  const [scopeOfWork, setScopeOfWork] = useState(item.scopeOfWork ?? "")
  const [location, setLocation] = useState(item.location ?? "")
  const [customerContact, setCustomerContact] = useState(item.customerContact ?? "")
  const [priority, setPriority] = useState<ExecutionPriority>(item.priority)
  const [plannedStartAt, setPlannedStartAt] = useState<Date | undefined>(
    fromApiDate(item.plannedStartAt)
  )
  const [dueAt, setDueAt] = useState<Date | undefined>(fromApiDate(item.dueAt))
  const [attempted, setAttempted] = useState(false)
  const pending = update.isPending
  const titleError =
    attempted && !title.trim() ? "عنوان پرونده الزامی است." : undefined
  const dateError =
    plannedStartAt && dueAt && plannedStartAt.getTime() > dueAt.getTime()
      ? "موعد تحویل نباید قبل از تاریخ شروع باشد."
      : undefined

  async function submit(event: FormEvent) {
    event.preventDefault()
    setAttempted(true)
    if (!title.trim() || dateError || pending) return
    const payload: UpdateExecutionCasePayload = {
      expectedRevision: item.revision,
      title: title.trim(),
      description: description.trim() || null,
      scopeOfWork: scopeOfWork.trim() || null,
      location: location.trim() || null,
      customerContact: customerContact.trim() || null,
      priority,
      plannedStartAt: toApiDate(plannedStartAt),
      dueAt: toApiDate(dueAt),
    }
    try {
      await update.mutateAsync(payload)
      toast.success("پرونده اجرایی به‌روزرسانی شد.")
      onClose()
    } catch (error) {
      toast.error(getApiErrorMessage(error, "به‌روزرسانی پرونده انجام نشد."))
    }
  }

  return (
    <ResponsiveModal
      open
      onClose={() => {
        if (!pending) onClose()
      }}
      icon={Pencil}
      title="ویرایش پرونده اجرایی"
      description={item.title}
      size="lg"
    >
      <form onSubmit={(event) => void submit(event)} className="grid gap-5">
        <CaseFormFields
          title={title}
          setTitle={setTitle}
          description={description}
          setDescription={setDescription}
          scopeOfWork={scopeOfWork}
          setScopeOfWork={setScopeOfWork}
          location={location}
          setLocation={setLocation}
          customerContact={customerContact}
          setCustomerContact={setCustomerContact}
          priority={priority}
          setPriority={setPriority}
          plannedStartAt={plannedStartAt}
          setPlannedStartAt={setPlannedStartAt}
          dueAt={dueAt}
          setDueAt={setDueAt}
          disabled={pending}
          titleError={titleError}
          dateError={dateError}
        />
        <FormActions
          onCancel={onClose}
          pending={pending}
          disabled={!title.trim() || Boolean(dateError)}
        />
      </form>
    </ResponsiveModal>
  )
}
