import { useState } from "react"
import { RequestCommunicationPanel } from "./RequestCommunicationPanel"
import { SearchableOptionSelect } from "@/components/shared/SearchableOptionSelect"
import { useDebouncedValue } from "@/lib/useDebouncedValue"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  Building2,
  FileText,
  History,
  Link2,
  Route,
  UserRound,
  Unlink,
  Trash2,
  Archive,
  Plus,
} from "lucide-react"
import { Link, useNavigate, useParams } from "react-router-dom"
import { toast } from "sonner"

import { ConfirmDialog } from "@/components/shared/ConfirmDialog"
import { ResponsiveModal } from "@/components/shared/ResponsiveModal"
import { EntityRowActions } from "@/components/shared/EntityRowActions"
import {
  ContentList,
  ContentListItem,
  ContentSection,
} from "@/components/shared/ContentSection"
import { ErrorState } from "@/components/shared/ErrorState"
import { FormSection } from "@/components/shared/FormSection"
import { LoadingState } from "@/components/shared/LoadingState"
import { PageHero } from "@/components/shared/PageHero"
import { QueryContent } from "@/components/shared/QueryContent"
import { StatusBadge } from "@/components/shared/StatusBadge"
import { uiText } from "@/config/uiText"
import { normalizeAppError } from "@/lib/appError"
import { formatJalaliDateTime } from "@/lib/date/jalali"
import { useAuthStore } from "@/store/authStore"
import { Button } from "@workspace/ui/components/button"
import { FormField } from "@workspace/ui/components/form-field"
import { NativeSelect } from "@workspace/ui/components/native-select"
import { Textarea } from "@workspace/ui/components/textarea"

import { DynamicRequestForm } from "./DynamicRequestForm"
import { internalRequestApi } from "./customerRequests.api"
import { deleteTask } from "@/features/tasks/api/tasks.api"
import { archiveOpportunity } from "@/features/opportunities/api/opportunities.api"
import { technicalApi } from "@/features/technical/api"
import {
  requestPriorityFa,
  requestPriorityTone,
  requestStatusFa,
  requestStatusTone,
} from "./customerRequests.presentation"
import type {
  CustomerRequest,
  RequestCrmLink,
  RequestPriority,
  RequestRoutingDestination,
} from "./customerRequests.types"

const routingFa: Record<RequestRoutingDestination, string> = {
  MANUAL: "رسیدگی دستی",
  TASK: "کار داخلی",
  TECHNICAL_DOCUMENT: "مرکز فنی",
  OPPORTUNITY: "فرصت فروش",
}

type CrmTargetType = "TASK" | "OPPORTUNITY" | "TECHNICAL_DOCUMENT"

function mutationError(error: unknown, fallback: string) {
  const normalized = normalizeAppError(error, fallback)
  toast.error(normalized.message)
}

function CustomerRequestOperationsPanel({
  request,
}: {
  request: CustomerRequest
}) {
  const client = useQueryClient()
  const user = useAuthStore((state) => state.user)
  const permissions = user?.permissions ?? []
  const [priority, setPriority] = useState<RequestPriority>(
    request.priority ?? "NORMAL"
  )
  const [assignee, setAssignee] = useState(request.assignedToId ?? "")
  const [team, setTeam] = useState(request.responsibleTeamId ?? "")
  const [assignmentMode, setAssignmentMode] = useState<"NONE" | "SELF" | "TEAM" | "USER">(request.responsibleTeamId ? "TEAM" : request.assignedToId && request.assignedToId === user?.id ? "SELF" : request.assignedToId ? "USER" : "NONE")
  const [assigneeSearch, setAssigneeSearch] = useState("")
  const debouncedAssigneeSearch = useDebouncedValue(assigneeSearch, 250)
  const [routing, setRouting] = useState<RequestRoutingDestination>(
    request.routingDestination ??
      request.requestType.defaultRoutingDestination ??
      "MANUAL"
  )
  const [reason, setReason] = useState(request.triageReason ?? "")
  const [creationKeys, setCreationKeys] = useState(() => ({ TASK: crypto.randomUUID(), OPPORTUNITY: crypto.randomUUID(), TECHNICAL_DOCUMENT: crypto.randomUUID() }))
  const [unlinkTarget, setUnlinkTarget] = useState<RequestCrmLink | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<RequestCrmLink | null>(null)
  const [archiveTarget, setArchiveTarget] = useState<RequestCrmLink | null>(null)

  const assignees = useQuery({
    queryKey: ["customer-request-assignees", user?.id, user?.organizationId, team, debouncedAssigneeSearch],
    queryFn: () => internalRequestApi.assignees({ ...(team && { teamId: team }), ...(debouncedAssigneeSearch.trim() && { search: debouncedAssigneeSearch.trim() }) }),
    enabled: permissions.includes("customer-request:assign") && (assignmentMode === "USER" || (assignmentMode === "TEAM" && Boolean(team))),
  })
  const options = useQuery({
    queryKey: ["customer-request-triage-options"],
    queryFn: internalRequestApi.triageOptions,
  })
  const selectedAssignee = useQuery({
    queryKey: ["customer-request-selected-assignee", user?.id, user?.organizationId, team, assignee],
    enabled: Boolean(assignee),
    queryFn: async () => (await internalRequestApi.assignees({ selectedId: assignee, ...(team && { teamId: team }) }))[0] ?? null,
  })
  const links = useQuery({
    queryKey: ["customer-request-links", request.id],
    queryFn: () => internalRequestApi.links(request.id),
  })

  const refresh = () => {
    void client.invalidateQueries({
      queryKey: ["customer-request-internal", request.id],
    })
    void client.invalidateQueries({
      queryKey: ["customer-request-links", request.id],
    })
    void client.invalidateQueries({
      queryKey: ["customer-request-triage-history", request.id],
    })
    void client.invalidateQueries({ queryKey: ["customer-requests-inbox"] })
    void client.invalidateQueries({ queryKey: ["customer-request-timeline", request.id] })
    void client.invalidateQueries({ queryKey: ["tasks"] })
    void client.invalidateQueries({ queryKey: ["opportunities"] })
    void client.invalidateQueries({ queryKey: ["technical-center"] })
  }

  const triage = useMutation({
    mutationFn: () =>
      internalRequestApi.updateTriage(request.id, {
        expectedRevision: request.revision ?? 1,
        priority,
        ...(permissions.includes("customer-request:assign") && {
          assignedToId: assignee || null,
          responsibleTeamId: team || null,
        }),
        ...(permissions.includes("customer-request:route") && {
          routingDestination: routing,
        }),
        internalReason: reason,
        completeTriage: true,
      }),
    onSuccess: () => {
      toast.success("تریاژ ثبت شد.")
      refresh()
    },
    onError: (error) =>
      mutationError(error, "ثبت تریاژ انجام نشد؛ صفحه را تازه‌سازی کنید."),
  })
  const unlink = useMutation({
    mutationFn: (linkId: string) =>
      internalRequestApi.unlink(request.id, linkId, "حذف پیوند"),
    onSuccess: () => {
      setUnlinkTarget(null)
      refresh()
    },
    onError: (error) => mutationError(error, "حذف پیوند انجام نشد."),
  })
  const create = useMutation({
    mutationFn: (kind: CrmTargetType) => {
      if (!user?.id) throw new Error("Authenticated user is required")
      const idempotencyKey = creationKeys[kind]
      if (kind === "TASK") {
        return internalRequestApi.createLinkedTask(request.id, {
          title: request.title,
          assignedToId: user.id,
          idempotencyKey,
        })
      }
      if (kind === "OPPORTUNITY") {
        return internalRequestApi.createLinkedOpportunity(request.id, {
          title: request.title,
          ownerId: user.id,
          idempotencyKey,
        })
      }
      return internalRequestApi.createLinkedTechnicalDocument(request.id, {
        title: request.title,
        ownerId: user.id,
        documentType: "CUSTOMER_REQUEST",
        idempotencyKey,
      })
    },
    onSuccess: (_, kind) => {
      setCreationKeys(current => ({ ...current, [kind]: crypto.randomUUID() }))
      toast.success("رکورد ساخته و به درخواست پیوند شد.")
      refresh()
    },
    onError: (error) => mutationError(error, "ایجاد رکورد مرتبط انجام نشد."),
  })
  const removeTask = useMutation({
    mutationFn: (taskId: string) => deleteTask(taskId),
    onSuccess: () => {
      setDeleteTarget(null)
      toast.success("کار حذف شد؛ سابقهٔ ارتباط در درخواست باقی می‌ماند.")
      refresh()
      void client.invalidateQueries({ queryKey: ["tasks"] })
    },
    onError: error => mutationError(error, "حذف کار انجام نشد."),
  })

  const canAssign = permissions.includes("customer-request:assign")
  const archiveRecord = useMutation({
    mutationFn: async (record: RequestCrmLink) => {
      const archiveReason = `بایگانی از درخواست مشتری ${request.trackingNumber || request.title}`
      if (record.opportunity) return archiveOpportunity(record.opportunity.id, archiveReason)
      if (record.technicalDocument) {
        const document = record.technicalDocument
        if (document.revision === undefined) throw new Error("اطلاعات سند را تازه‌سازی کنید")
        return technicalApi.documents.transition(document.id, "ARCHIVED", document.revision, archiveReason)
      }
      throw new Error("رکورد قابل بایگانی نیست")
    },
    onSuccess: () => { setArchiveTarget(null); toast.success("رکورد بایگانی شد؛ پیوند و سوابق آن حفظ شدند."); refresh() },
    onError: error => mutationError(error, "بایگانی انجام نشد."),
  })
  const canRoute = permissions.includes("customer-request:route")
  const canLink = permissions.includes("customer-request:link")

  return (
    <div className="grid min-w-0 gap-4">
      {permissions.includes("customer-request:triage") ? (
        <FormSection
          title="تعیین مسئول و مسیر رسیدگی"
          description="اولویت، تیم، مسئول رسیدگی و مسیر پیشنهادی را تعیین کنید. ایجاد کار، فرصت یا سند فنی از بخش رکوردهای مرتبط انجام می‌شود."
          footer={
            <div className="flex justify-end">
              <Button
                type="button"
                disabled={triage.isPending || (canAssign && ((assignmentMode === "TEAM" && !team) || (assignmentMode === "USER" && !assignee)))}
                aria-busy={triage.isPending || undefined}
                onClick={() => triage.mutate()}
              >
                {triage.isPending ? "در حال ثبت..." : "ثبت بررسی و ارجاع"}
              </Button>
            </div>
          }
        >
          <div className="grid min-w-0 gap-4 sm:grid-cols-2">
            <FormField label="اولویت">
              {(fieldProps) => (
                <NativeSelect
                  {...fieldProps}
                  value={priority}
                  onChange={(event) =>
                    setPriority(event.target.value as RequestPriority)
                  }
                >
                  {Object.entries(requestPriorityFa).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </NativeSelect>
              )}
            </FormField>
            <FormField
              label="مقصد عملیاتی"
              disabled={!canRoute}
              description={
                canRoute ? undefined : "مجوز تغییر مقصد عملیاتی برای شما فعال نیست."
              }
            >
              {(fieldProps) => (
                <NativeSelect
                  {...fieldProps}
                  value={routing}
                  onChange={(event) => setRouting(event.target.value as RequestRoutingDestination)}
                >
                  {Object.entries(routingFa).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </NativeSelect>
              )}
            </FormField>
            <FormField label="دامنه واگذاری" disabled={!canAssign} className="sm:col-span-2">
              {fieldProps => <NativeSelect {...fieldProps} value={assignmentMode} onChange={event => {
                const mode = event.target.value as typeof assignmentMode
                setAssignmentMode(mode); setTeam(""); setAssignee(mode === "SELF" ? user?.id ?? "" : ""); setAssigneeSearch("")
              }}><option value="NONE">بدون واگذاری</option><option value="SELF">خودم</option><option value="TEAM">تیم و اعضای آن</option><option value="USER">کاربر مشخص</option></NativeSelect>}
            </FormField>
            {assignmentMode === "SELF" ? <p className="rounded-xl bg-muted/30 p-3 text-sm sm:col-span-2">این درخواست به خود شما واگذار می‌شود.</p> : null}
            {assignmentMode === "TEAM" ? <FormField
              label="تیم مسئول"
              disabled={!canAssign}
              description={
                canAssign
                  ? undefined
                  : "مجوز تغییر تیم مسئول برای شما فعال نیست."
              }
            >
              {(fieldProps) => (
                <NativeSelect
                  {...fieldProps}
                  value={team}
                  onChange={(event) => { setTeam(event.target.value); setAssignee(""); setAssigneeSearch("") }}
                >
                  <option value="">بدون تیم</option>
                  {options.data?.teams.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </NativeSelect>
              )}
            </FormField> : null}
            {assignmentMode === "TEAM" || assignmentMode === "USER" ? <FormField
              label="مسئول"
              disabled={!canAssign || (assignmentMode === "TEAM" && !team)}
              description={
                !canAssign ? "مجوز تغییر مسئول برای شما فعال نیست." : team ? "فقط اعضای فعال تیم انتخاب‌شده نمایش داده می‌شوند؛ می‌توانید تیم را بدون تعیین شخص ثبت کنید." : "برای محدودکردن مسئول‌ها، ابتدا تیم را انتخاب کنید؛ بدون تیم می‌توانید مستقیم به کاربر واگذار کنید."
              }
            >
              {() => (
                <SearchableOptionSelect
                  ariaLabel="مسئول" value={assignee || undefined}
                  options={[...(assigneeSearch === debouncedAssigneeSearch ? assignees.data ?? [] : []), ...(selectedAssignee.data && !assignees.data?.some(person => person.id === selectedAssignee.data?.id) ? [selectedAssignee.data] : [])].map(person => ({ id: person.id, label: person.fullName || person.label || person.email || person.id, secondary: person.email }))}
                  onChange={value => { setAssignee(value ?? ""); setAssigneeSearch("") }}
                  search={assigneeSearch} onSearchChange={setAssigneeSearch}
                  placeholder={assignmentMode === "TEAM" && !team ? "ابتدا تیم مسئول را انتخاب کنید" : team ? "انتخاب مسئول از اعضای تیم" : "انتخاب مسئول"}
                  searchPlaceholder="جست‌وجوی نام یا ایمیل مسئول..."
                  emptyText={assignees.isError ? "دریافت مسئول‌ها ناموفق بود." : "عضو فعالی با این جست‌وجو پیدا نشد."}
                  loading={assignees.isFetching || assigneeSearch !== debouncedAssigneeSearch} disabled={!canAssign || (assignmentMode === "TEAM" && !team)}
                />
              )}
            </FormField> : null}
            {assignees.isError && canAssign && (assignmentMode === "TEAM" || assignmentMode === "USER") ? <p role="alert" className="text-sm text-[var(--destructive-foreground)] sm:col-span-2">دریافت فهرست مسئول‌ها ناموفق بود.<Button type="button" variant="ghost" onClick={() => void assignees.refetch()}>تلاش مجدد</Button></p> : null}
            <FormField
              label="توضیح داخلی بررسی و ارجاع"
              optional
              className="sm:col-span-2"
            >
              {(fieldProps) => (
                <Textarea
                  {...fieldProps}
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                />
              )}
            </FormField>
          </div>
        </FormSection>
      ) : null}

      <ContentSection
        title="رکوردهای مرتبط CRM"
        description="کارها، فرصت‌ها و اسناد فنی متصل به این درخواست"
        icon={Link2}
        action={canLink ? <div className="flex flex-wrap gap-2">
          {permissions.includes("task:create") ? <Button type="button" size="sm" variant="outline" aria-label="ایجاد کار" title="ایجاد کار" disabled={create.isPending} onClick={() => create.mutate("TASK")}><Plus className="size-4" />کار</Button> : null}
          {permissions.includes("opportunity:create") ? <Button type="button" size="sm" variant="outline" aria-label="ایجاد فرصت" title="ایجاد فرصت" disabled={create.isPending} onClick={() => create.mutate("OPPORTUNITY")}><Plus className="size-4" />فرصت</Button> : null}
          {permissions.includes("technical-document:manage") ? <Button type="button" size="sm" variant="outline" aria-label="ایجاد سند فنی" title="ایجاد سند فنی" disabled={create.isPending} onClick={() => create.mutate("TECHNICAL_DOCUMENT")}><Plus className="size-4" />سند فنی</Button> : null}
        </div> : undefined}
      >
        <div className="max-h-80 overflow-y-auto overscroll-contain pe-1" role="region" aria-label="فهرست رکوردهای مرتبط" tabIndex={0}>
        <QueryContent
          query={links}
          errorTitle="دریافت رکوردهای مرتبط انجام نشد"
        >
          <ContentList>
            {links.data?.map((item) => {
              const entity =
                item.task || item.opportunity || item.technicalDocument
              const path = item.task
                ? `/tasks/${item.task.id}`
                : item.opportunity
                  ? `/opportunities/${item.opportunity.id}`
                  : `/technical/documents/${item.technicalDocument?.id}`
              return (
                <ContentListItem
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-2"
                >
                  <Link
                    className="min-w-0 font-semibold break-words text-primary hover:underline"
                    to={path}
                  >
                    {entity?.title}
                  </Link>
                   <EntityRowActions label={`عملیات ${entity?.title ?? "رکورد"}`} actions={[
                     { id: "unlink", label: "حذف پیوند", icon: Unlink, visible: canLink, disabled: unlink.isPending || removeTask.isPending || archiveRecord.isPending, onClick: () => setUnlinkTarget(item) },
                     { id: "delete", label: "حذف کامل کار", icon: Trash2, variant: "danger", visible: Boolean(item.task) && permissions.includes("task:delete"), disabled: removeTask.isPending || unlink.isPending, onClick: () => setDeleteTarget(item) },
                     { id: "archive", label: "بایگانی رکورد", icon: Archive, visible: item.opportunity ? permissions.includes("opportunity:archive") : Boolean(item.technicalDocument) && permissions.includes("technical-document:manage"), disabled: archiveRecord.isPending || unlink.isPending || Boolean(item.opportunity?.archivedAt) || item.technicalDocument?.status === "ARCHIVED", onClick: () => setArchiveTarget(item) },
                   ]} />
                </ContentListItem>
              )
            })}
            {!links.data?.length ? (
              <p className="text-sm text-muted-foreground">
                رکورد مرتبطی ثبت نشده است.
              </p>
            ) : null}
          </ContentList>
        </QueryContent>
        </div>
      </ContentSection>

      <ConfirmDialog open={Boolean(deleteTarget)} onOpenChange={open => { if (!open) setDeleteTarget(null) }} title="حذف کامل کار" description={`کار «${deleteTarget?.task?.title ?? ""}» از سیستم حذف می‌شود، نه فقط پیوند آن. ارتباط آن با سایر درخواست‌ها نیز قطع می‌شود. این عملیات قابل بازگشت نیست.`} confirmLabel="حذف کامل کار" isPending={removeTask.isPending} onConfirm={() => { if (deleteTarget?.task) removeTask.mutate(deleteTarget.task.id) }} />
      <ConfirmDialog open={Boolean(archiveTarget)} onOpenChange={open => { if (!open) setArchiveTarget(null) }} title="بایگانی رکورد مرتبط" description={`رکورد «${archiveTarget?.opportunity?.title || archiveTarget?.technicalDocument?.title || ""}» بایگانی می‌شود. رکورد حذف کامل نمی‌شود و پیوند و سوابق آن حفظ خواهند شد.`} confirmLabel="بایگانی" isPending={archiveRecord.isPending} onConfirm={() => { if (archiveTarget) archiveRecord.mutate(archiveTarget) }} />
      <ConfirmDialog
        open={Boolean(unlinkTarget)}
        onOpenChange={(open) => {
          if (!open) setUnlinkTarget(null)
        }}
        title="حذف پیوند رکورد"
        description={`پیوند «${
          unlinkTarget?.task?.title ||
          unlinkTarget?.opportunity?.title ||
          unlinkTarget?.technicalDocument?.title ||
          "رکورد انتخاب‌شده"
        }» از این درخواست حذف می‌شود.`}
        confirmLabel="حذف پیوند"
        isPending={unlink.isPending}
        onConfirm={() => {
          if (unlinkTarget) unlink.mutate(unlinkTarget.id)
        }}
      />
    </div>
  )
}

function OperationalHistoryModal({ requestId, open, onClose }: { requestId: string; open: boolean; onClose: () => void }) {
  const history = useQuery({ queryKey: ["customer-request-triage-history", requestId], queryFn: () => internalRequestApi.triageHistory(requestId), enabled: open })
  const labels: Record<string, string> = { TRIAGE_COMPLETED: "تعیین مسئول و مسیر رسیدگی", TRIAGE_UPDATED: "ویرایش ارجاع", CRM_RECORD_LINKED: "ثبت پیوند", CRM_LINK_REMOVED: "حذف پیوند", CRM_RECORD_CREATED_AND_LINKED: "ایجاد رکورد مرتبط", CRM_TASK_DELETED: "حذف کار مرتبط" }
  return <ResponsiveModal open={open} onClose={onClose} title="تاریخچه عملیاتی" icon={History}>
    <div className="max-h-[60vh] overflow-y-auto overscroll-contain pe-1" role="region" aria-label="رویدادهای عملیاتی" tabIndex={0}>
      <QueryContent query={history} errorTitle="دریافت تاریخچه عملیاتی انجام نشد"><ContentList>
        {history.data?.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id)).map(item => <ContentListItem key={item.id}><strong className="text-sm">{labels[item.action] ?? "عملیات ثبت‌شده"}</strong><p className="mt-1 break-words text-sm text-muted-foreground">{item.actor.fullName}{item.internalReason ? ` · ${item.internalReason}` : ""}</p><time className="mt-1 block text-xs text-muted-foreground">{formatJalaliDateTime(item.createdAt)}</time></ContentListItem>)}
        {history.isSuccess && !history.data?.length ? <p className="text-sm text-muted-foreground">رویدادی ثبت نشده است.</p> : null}
      </ContentList></QueryContent>
    </div>
  </ResponsiveModal>
}

export function CustomerRequestInternalDetailPage() {
  const [statusHistoryOpen, setStatusHistoryOpen] = useState(false)
  const [operationsHistoryOpen, setOperationsHistoryOpen] = useState(false)
  const canReply = useAuthStore(state => Boolean(state.user?.permissions.includes("customer-request:manage")))
  const communicationScope = useAuthStore(state => `${state.user?.id}:${state.user?.organizationId}:${state.revision}`)
  const { id = "" } = useParams()
  const navigate = useNavigate()
  const client = useQueryClient()
  const query = useQuery({
    queryKey: ["customer-request-internal", id],
    queryFn: () => internalRequestApi.detail(id),
    enabled: Boolean(id),
  })
  const [next, setNext] = useState<string>("")
  const [customerNote, setCustomerNote] = useState("")
  const [reason, setReason] = useState("")

  const change = useMutation({
    mutationFn: () =>
      internalRequestApi.status(
        id,
        next,
        customerNote,
        reason
      ),
    onSuccess: () => {
      setNext("")
      setCustomerNote("")
      setReason("")
      toast.success("مرحله به‌روزرسانی شد.")
      void client.invalidateQueries({
        queryKey: ["customer-request-internal", id],
      })
    },
    onError: (error) => mutationError(error, "ثبت وضعیت انجام نشد."),
  })

  if (query.isLoading) {
    return <LoadingState rows={7} />
  }
  if (query.isError) {
    const error = normalizeAppError(query.error)
    const missing = error.kind === "not-found"
    return (
      <ErrorState
        title={missing ? "درخواست در دسترس نیست" : "دریافت درخواست انجام نشد"}
        description={error.message}
        retryLabel={missing ? undefined : uiText.common.retry}
        onRetry={missing ? undefined : () => void query.refetch()}
      />
    )
  }
  if (!query.data) {
    return (
      <ErrorState
        title="درخواست در دسترس نیست"
        description="این درخواست پیدا نشد یا دیگر در محدوده دسترسی شما قرار ندارد."
      />
    )
  }

  const request = query.data
  const companyName =
    request.company?.brandName || request.company?.legalName || "شرکت ثبت نشده"

  return (
    <div className="mx-auto grid w-full max-w-[1500px] min-w-0 gap-4">
      <PageHero
        title={request.title}
        description="جزئیات درخواست مشتری و عملیات داخلی مرتبط با آن"
        accessBadge={{ label: "درخواست مشتری", icon: FileText }}
        onBack={() => navigate("/customer-requests")}
        onRefresh={() => query.refetch()}
        refreshing={query.isFetching}
        actions={<Button type="button" size="sm" variant="outline" onClick={() => setOperationsHistoryOpen(true)}><History className="size-4" />تاریخچه عملیاتی</Button>}
        metadata={
          <>
            <StatusBadge tone={requestStatusTone[request.status]}>
              {request.executionStage?.name ?? requestStatusFa[request.status]}
            </StatusBadge>
            <StatusBadge
              tone={requestPriorityTone[request.priority ?? "NORMAL"]}
              dot={false}
            >
              {requestPriorityFa[request.priority ?? "NORMAL"]}
            </StatusBadge>
          </>
        }
        facts={[
          {
            id: "company",
            label: "شرکت",
            value: companyName,
            icon: Building2,
          },
          {
            id: "type",
            label: "نوع درخواست",
            value: request.requestType.displayName,
            icon: Route,
          },
          {
            id: "tracking",
            label: "شماره پیگیری",
            value: <span dir="ltr">{request.trackingNumber || "-"}</span>,
            icon: FileText,
          },
          {
            id: "creator",
            label: "ثبت‌کننده",
            value: request.creator?.fullName || "ثبت نشده",
            icon: UserRound,
          },
        ]}
      />

      <div className="grid min-w-0 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(320px,390px)]">
        <main className="grid min-w-0 gap-4">
          {request.status !== "DRAFT" ? <RequestCommunicationPanel key={`${communicationScope}:${request.id}`} requestId={request.id} internal canManage={canReply} /> : null}
          <details className="group rounded-2xl border bg-card">
          <summary className="cursor-pointer p-4 text-sm font-bold">اطلاعات ثبت‌شده توسط مشتری <span className="ms-2 text-xs font-normal text-muted-foreground">مشاهده پاسخ‌های فرم</span></summary>
           <div className="max-h-[32rem] overflow-y-auto overscroll-contain border-t p-4">
            {request.formVersion ? (
              <DynamicRequestForm
                schema={request.formVersion.schema}
                requestId={request.id}
                internal
                value={request.answers ?? {}}
                onChange={() => {}}
                disabled
              />
            ) : (
              <p className="text-sm text-muted-foreground">
                پاسخی برای این درخواست ثبت نشده است.
              </p>
            )}
           </div>
          </details>
        </main>

        <aside className="grid min-w-0 gap-4">
          <CustomerRequestOperationsPanel
            key={`${request.id}-${request.revision ?? 1}`}
            request={request}
          />

          <FormSection
            title="تغییر وضعیت"
            description="برای اعلام نتیجه یا درخواست اطلاعات تکمیلی، از اقدامات بخش ارسال پیام جدید استفاده کنید."
            actions={<Button type="button" size="icon" variant="ghost" title="تاریخچه وضعیت" aria-label="تاریخچه وضعیت" onClick={() => setStatusHistoryOpen(true)}><History className="size-4" /></Button>}
            footer={
              <div className="flex justify-end">
                <Button
                  type="button"
                  disabled={!next || change.isPending || (request.allowedTransitions?.some(edge => edge.toStage.id === next && edge.requireNote) && !customerNote.trim() && !reason.trim())}
                  aria-busy={change.isPending || undefined}
                  onClick={() => change.mutate()}
                >
                  {change.isPending ? "در حال ثبت..." : "ثبت وضعیت"}
                </Button>
              </div>
            }
          >
            <div className="grid gap-4">
              <FormField label="وضعیت جدید" required>
                {(fieldProps) => (
                  <NativeSelect
                    {...fieldProps}
                    value={next}
                    onChange={(event) =>
                      setNext(event.target.value)
                    }
                  >
                    <option value="">انتخاب وضعیت مجاز</option>
                    {request.allowedTransitions?.map(({ toStage, requireNote }) => (
                      <option key={toStage.id} value={toStage.id}>
                        {toStage.name}{requireNote ? " (توضیح الزامی)" : ""}
                      </option>
                    ))}
                  </NativeSelect>
                )}
              </FormField>
              <FormField
                label="توضیح برای مشتری"
                optional
                description="این متن برای مشتری قابل مشاهده است."
              >
                {(fieldProps) => (
                  <Textarea
                    {...fieldProps}
                    value={customerNote}
                    onChange={(event) => setCustomerNote(event.target.value)}
                  />
                )}
              </FormField>
              <FormField
                label="دلیل داخلی"
                optional
                description="این متن برای مشتری نمایش داده نمی‌شود."
              >
                {(fieldProps) => (
                  <Textarea
                    {...fieldProps}
                    value={reason}
                    onChange={(event) => setReason(event.target.value)}
                  />
                )}
              </FormField>
            </div>
          </FormSection>
        </aside>
      </div>
      <ResponsiveModal open={statusHistoryOpen} onClose={() => setStatusHistoryOpen(false)} title="تاریخچه وضعیت" icon={History}>
            <div className="max-h-[60vh] overflow-y-auto overscroll-contain pe-1" role="region" aria-label="رویدادهای وضعیت" tabIndex={0}><ContentList>
              {request.histories?.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id)).map((item) => (
                <ContentListItem key={item.id}>
                  <StatusBadge tone={requestStatusTone[item.newStatus]}>
                    {item.stageName ?? requestStatusFa[item.newStatus]}
                  </StatusBadge>
                  <p className="mt-2 text-sm break-words text-muted-foreground">
                    {item.customerVisibleExplanation || item.internalReason || "بدون توضیح"}
                  </p>
                  <time className="mt-1 block text-xs text-muted-foreground">
                    {formatJalaliDateTime(item.createdAt)}
                  </time>
                </ContentListItem>
              ))}
              {!request.histories?.length ? (
                <p className="text-sm text-muted-foreground">هنوز تغییری در وضعیت ثبت نشده است.</p>
              ) : null}
            </ContentList></div>
      </ResponsiveModal>
      <OperationalHistoryModal requestId={request.id} open={operationsHistoryOpen} onClose={() => setOperationsHistoryOpen(false)} />
    </div>
  )
}
