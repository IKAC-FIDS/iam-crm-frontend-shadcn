import { useState } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { useNavigate, useParams } from "react-router-dom"
import { LinkedCustomerRequests } from "@/features/customerRequests/LinkedCustomerRequests"
import {
  BookOpen,
  FileText,
  FolderOpen,
  Gavel,
  PackageOpen,
  Edit3,
  Plus,
  Trash2,
  AlertTriangle,
  CheckCircle2,
  Link2,
  ListChecks,
  Download,
  Eye,
  UploadCloud,
} from "lucide-react"
import { Button } from "@workspace/ui/components/button"
import { FormField } from "@workspace/ui/components/form-field"
import { Input } from "@workspace/ui/components/input"
import { Textarea } from "@workspace/ui/components/textarea"
import { Checkbox } from "@workspace/ui/components/checkbox"
import { PageHero } from "@/components/shared/PageHero"
import { EntityListPage } from "@/components/shared/EntityListPage"
import { QueryContent } from "@/components/shared/QueryContent"
import { FormSection } from "@/components/shared/FormSection"
import { FormActions } from "@/components/shared/FormActions"
import { ResponsiveModal } from "@/components/shared/ResponsiveModal"
import { EmptyState } from "@/components/shared/EmptyState"
import { EntityRowActions } from "@/components/shared/EntityRowActions"
import { StatusBadge } from "@/components/shared/StatusBadge"
import { PersianDatePicker } from "@/components/shared/PersianDatePicker"
import { SearchableOptionSelect } from "@/components/shared/SearchableOptionSelect"
import { useDebouncedValue } from "@/lib/useDebouncedValue"
import { getApiErrorMessage } from "@/lib/apiResponse"
import {
  ATTACHMENT_ACCEPT,
  canPreviewAttachment,
  downloadAttachment,
  previewAttachment,
} from "@/lib/attachmentFiles"
import { useAuthStore } from "@/store/authStore"
import { TechnicalFormDialog } from "../components/TechnicalFormDialog"
import { ArtifactPanel } from "@/features/artifacts/components/ArtifactPanel"
import { ScopedUserSelect } from "../components/ScopedUserSelect"
import { TenderProcessGuide } from "../components/TenderProcessGuide"
import {
  KnowledgeReviewBadge,
  KnowledgeVisibilityBadge,
  LifecycleActions,
  ReleaseSupportBadge,
  TechnicalStatusBadge,
} from "../components/TechnicalPrimitives"
import { technicalApi, technicalLookups } from "../api"
import {
  useRequirementMutations,
  useRequirements,
  useTechnicalDetail,
  useTechnicalTransition,
  useTenderWorkflow,
  useTenderWorkflowMutations,
  technicalKeys,
} from "../hooks"
import {
  documentPresentation,
  documentTransitions,
  faDate,
  knowledgePresentation,
  knowledgeTransitions,
  relationName,
  releasePresentation,
  releaseTransitions,
  requirementPresentation,
  resourcePresentation,
  resourceTypeLabels,
  tenderPresentation,
  tenderTransitions,
  tenderTypeLabels,
} from "../presentation"
import type {
  DocumentStatus,
  DocumentVersion,
  KnowledgeArticle,
  KnowledgeStatus,
  ReleaseStatus,
  RequirementPayload,
  TechnicalDocument,
  TechnicalKind,
  TechnicalRelease,
  Tender,
  TenderRequirement,
  TenderReviewType,
  TenderStatus,
} from "../types"

const metaClass = "grid gap-1 rounded-xl bg-[var(--app-background)] p-3"
function usePermissions() {
  return useAuthStore((s) => s.user?.permissions ?? [])
}
function Meta({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className={metaClass}>
      <dt className="text-xs font-bold text-muted-foreground">{label}</dt>
      <dd className="text-sm font-semibold break-words">{value || "—"}</dd>
    </div>
  )
}
function DetailShell({
  kind,
  title,
  description,
  icon: Icon,
  entity,
  canManage,
  children,
  lifecycle,
}: {
  kind: TechnicalKind
  title: string
  description?: string | null
  icon: typeof PackageOpen
  entity: { id: string }
  canManage: boolean
  children: React.ReactNode
  lifecycle?: React.ReactNode
}) {
  const nav = useNavigate(),
    [editing, setEditing] = useState(false)
  return (
    <EntityListPage>
      <PageHero
        title={title}
        description={description || undefined}
        eyebrow="مرکز فنی"
        icon={Icon}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="ghost" onClick={() => nav(`/technical/${kind}`)}>
              بازگشت
            </Button>
            {canManage ? (
              <Button variant="outline" onClick={() => setEditing(true)}>
                <Edit3 className="size-4" />
                ویرایش
              </Button>
            ) : null}
          </div>
        }
        metadata={lifecycle}
      />
      {children}
      <TechnicalFormDialog
        open={editing}
        onOpenChange={setEditing}
        kind={kind}
        item={entity}
      />
    </EntityListPage>
  )
}

export function TechnicalReleaseDetailPage() {
  const { id } = useParams(),
    nav = useNavigate(),
    q = useTechnicalDetail("releases", id),
    p = usePermissions(),
    transition = useTechnicalTransition("releases")
  return (
    <QueryContent query={q} errorTitle="دریافت انتشار ناموفق بود">
      {q.data ? <ReleaseDetail item={q.data} /> : null}
    </QueryContent>
  )
  function ReleaseDetail({ item }: { item: TechnicalRelease }) {
    const canManage = p.includes("technical-release:manage"),
      canPublish = p.includes("technical-release:publish"),
      releaseDate = item.releaseDate ? new Date(item.releaseDate) : undefined,
      releaseSteps = Object.keys(releasePresentation.label) as ReleaseStatus[]
    return (
      <DetailShell
        kind="releases"
        title={item.title}
        description={item.summary}
        icon={PackageOpen}
        entity={item}
        canManage={canManage}
        lifecycle={
          <TechnicalStatusBadge
            status={item.status}
            presentation={releasePresentation}
          />
        }
      >
        <LifecycleActions
          targets={releaseTransitions[item.status]}
          presentation={releasePresentation}
          pending={transition.isPending}
          canTarget={(target: ReleaseStatus) =>
            target === "RELEASED" ||
            target === "DEPRECATED" ||
            target === "END_OF_LIFE"
              ? canPublish
              : canManage
          }
          requiresReason={(target) =>
            target === "DEPRECATED" ||
            target === "END_OF_LIFE" ||
            target === "ARCHIVED"
          }
          getTargetBlockReason={(target) => {
            if (target === "PLANNED" && !releaseDate) {
              return "ابتدا تاریخ انتشار را در فرم ویرایش مشخص کنید."
            }
            if (target === "RELEASED" && !releaseDate) {
              return "ابتدا تاریخ انتشار را در فرم ویرایش مشخص کنید."
            }
            if (
              target === "RELEASED" &&
              releaseDate &&
              releaseDate.getTime() > Date.now()
            ) {
              return "تاریخ برنامه‌ریزی‌شده انتشار هنوز فرا نرسیده است."
            }
            return undefined
          }}
          onTransition={async (status, reason) => {
            await transition.mutateAsync({
              id: item.id,
              status,
              revision: item.revision,
              reason,
            })
          }}
        />
        {transition.error ? <TenderTransitionError error={transition.error} /> : null}
        <FormSection
          title="روند انتشار"
          description="وضعیت جاری و مسیر استاندارد نسخه را در یک نگاه ببینید. بازگشت از برنامه‌ریزی به پیش‌نویس نیز از بخش عملیات بالا ممکن است."
        >
          <ol className="grid gap-2 sm:grid-cols-2 xl:grid-cols-6">
            {releaseSteps.map((status, index) => {
              const active = status === item.status
              return (
                <li
                  key={status}
                  aria-current={active ? "step" : undefined}
                  className={`flex min-h-14 items-center justify-between gap-2 rounded-xl border px-3 py-2 text-sm ${
                    active
                      ? "border-primary bg-primary/5"
                      : "border-[var(--app-divider)] bg-[var(--app-background)]"
                  }`}
                >
                  <span className="text-xs text-muted-foreground">
                    {index + 1}
                  </span>
                  <TechnicalStatusBadge
                    status={status}
                    presentation={releasePresentation}
                  />
                </li>
              )
            })}
          </ol>
        </FormSection>
        <FormSection title="هویت انتشار">
          <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Meta label="محصول" value={relationName(item.product)} />
            <Meta label="نسخه" value={<span dir="ltr">{item.version}</span>} />
            <Meta label="ایجادکننده" value={relationName(item.createdBy)} />
            <Meta label="آخرین ویرایش‌کننده" value={relationName(item.updatedBy)} />
            <Meta label="آخرین تغییر" value={faDate(item.updatedAt)} />
          </dl>
        </FormSection>
        <FormSection
          title="زمان‌بندی و پشتیبانی"
          description="ترتیب معتبر تاریخ‌ها: انتشار، شروع پشتیبانی، پایان پشتیبانی و سپس پایان عمر."
        >
          <div className="mb-3">
            <ReleaseSupportBadge release={item} />
          </div>
          <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Meta label="تاریخ انتشار" value={faDate(item.releaseDate)} />
            <Meta label="شروع پشتیبانی" value={faDate(item.supportStartDate)} />
            <Meta label="پایان پشتیبانی" value={faDate(item.supportEndDate)} />
            <Meta label="پایان عمر" value={faDate(item.endOfLifeDate)} />
          </dl>
        </FormSection>
        {p.includes("technical-document:view") ||
        p.includes("technical-resource:view") ? (
          <FormSection
            title="محتوای مرتبط"
            description="برای مشاهده یا مدیریت موارد مرتبط، وارد فهرست فیلترشده همان بخش شوید."
          >
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {p.includes("technical-document:view") ? (
                <RelatedReleaseLink
                  label="اسناد فنی"
                  count={item._count?.technicalDocuments ?? 0}
                  onClick={() =>
                    nav(`/technical/documents?releaseId=${item.id}`)
                  }
                />
              ) : null}
              {p.includes("technical-resource:view") ? (
                <RelatedReleaseLink
                  label="منابع فنی"
                  count={item._count?.technicalResources ?? 0}
                  onClick={() =>
                    nav(`/technical/resources?releaseId=${item.id}`)
                  }
                />
              ) : null}
            </div>
          </FormSection>
        ) : null}
        <FormSection title="یادداشت انتشار">
          <Readable value={item.releaseNotes} />
        </FormSection>
      </DetailShell>
    )
  }
}

function RelatedReleaseLink({
  label,
  count,
  onClick,
}: {
  label: string
  count: number
  onClick: () => void
}) {
  return (
    <Button
      type="button"
      variant="outline"
      className="h-auto min-h-16 justify-between rounded-xl px-4 py-3"
      onClick={onClick}
    >
      <span>{label}</span>
      <StatusBadge tone={count ? "info" : "neutral"}>
        {count.toLocaleString("fa-IR")}
      </StatusBadge>
    </Button>
  )
}
export function TechnicalKnowledgeDetailPage() {
  const { id } = useParams(),
    q = useTechnicalDetail("knowledge-base", id),
    p = usePermissions(),
    transition = useTechnicalTransition("knowledge-base")
  return (
    <QueryContent query={q} errorTitle="دریافت مقاله ناموفق بود">
      {q.data ? <Knowledge item={q.data} /> : null}
    </QueryContent>
  )
  function Knowledge({ item }: { item: KnowledgeArticle }) {
    const manage = p.includes("technical-knowledge:manage"),
      publish = p.includes("technical-knowledge:publish"),
      nextReviewAt = item.nextReviewAt ? new Date(item.nextReviewAt) : undefined,
      knowledgeSteps = Object.keys(
        knowledgePresentation.label
      ) as KnowledgeStatus[]
    return (
      <DetailShell
        kind="knowledge-base"
        title={item.title}
        description={item.summary}
        icon={BookOpen}
        entity={item}
        canManage={manage && item.status !== "PUBLISHED"}
        lifecycle={
          <TechnicalStatusBadge
            status={item.status}
            presentation={knowledgePresentation}
          />
        }
      >
        <LifecycleActions
          targets={knowledgeTransitions[item.status]}
          presentation={knowledgePresentation}
          pending={transition.isPending}
          canTarget={(t: KnowledgeStatus) =>
            t === "PUBLISHED" ? publish : manage
          }
          requiresReason={(target) => target === "ARCHIVED"}
          getTargetBlockReason={(target) =>
            target === "PUBLISHED" &&
            nextReviewAt &&
            nextReviewAt.getTime() <= Date.now()
              ? "تاریخ بازبینی بعدی گذشته است؛ ابتدا تاریخ آینده‌ای انتخاب کنید."
              : undefined
          }
          onTransition={async (status, reason) => {
            await transition.mutateAsync({ id: item.id, status, reason })
          }}
        />
        {transition.error ? <TenderTransitionError error={transition.error} /> : null}
        {item.status === "PUBLISHED" && manage ? (
          <div className="rounded-2xl border border-primary/20 bg-primary/5 px-4 py-3 text-sm leading-6 text-muted-foreground">
            برای حفظ نسخه منتشرشده، ویرایش مستقیم غیرفعال است. ابتدا وضعیت
            مقاله را به «در بازبینی» برگردانید.
          </div>
        ) : null}
        <FormSection
          title="روند انتشار مقاله"
          description="مقاله از پیش‌نویس وارد بازبینی می‌شود و پس از تأیید منتشر خواهد شد."
        >
          <ol className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
            {knowledgeSteps.map((status, index) => {
              const active = status === item.status
              return (
                <li
                  key={status}
                  aria-current={active ? "step" : undefined}
                  className={`flex min-h-14 items-center justify-between gap-2 rounded-xl border px-3 py-2 ${
                    active
                      ? "border-primary bg-primary/5"
                      : "border-[var(--app-divider)] bg-[var(--app-background)]"
                  }`}
                >
                  <span className="text-xs text-muted-foreground">
                    {index + 1}
                  </span>
                  <TechnicalStatusBadge
                    status={status}
                    presentation={knowledgePresentation}
                  />
                </li>
              )
            })}
          </ol>
        </FormSection>
        <FormSection title="فراداده مقاله">
          <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Meta label="دسته‌بندی" value={item.category} />
            <Meta
              label="دسترسی"
              value={<KnowledgeVisibilityBadge visibility={item.visibility} />}
            />
            <Meta label="نامک" value={<span dir="ltr">{item.slug}</span>} />
            <Meta label="نوع محتوا" value={item.contentType === "EXTERNAL_LINK" ? "لینک خارجی" : "متن داخل سامانه"} />
            <Meta label="محصول" value={relationName(item.product)} />
            <Meta
              label="انتشار فنی"
              value={
                item.release
                  ? `${relationName(item.release)}${item.release.version ? ` · ${item.release.version}` : ""}`
                  : "—"
              }
            />
            <Meta label="مالک" value={relationName(item.owner)} />
            <Meta label="نویسنده" value={relationName(item.author)} />
            <Meta label="بازبین" value={relationName(item.reviewer)} />
            <Meta label="تاریخ انتشار" value={faDate(item.publishedAt)} />
            <Meta label="آخرین بازبینی" value={faDate(item.lastReviewedAt)} />
            <Meta
              label="وضعیت بازبینی"
              value={<KnowledgeReviewBadge nextReviewAt={item.nextReviewAt} />}
            />
            <Meta label="بازبینی بعدی" value={faDate(item.nextReviewAt)} />
            <Meta label="آخرین تغییر" value={faDate(item.updatedAt)} />
          </dl>
        </FormSection>
        <FormSection title={item.contentType === "EXTERNAL_LINK" ? "منبع مقاله" : "محتوا"}>
          {item.contentType === "EXTERNAL_LINK" && item.externalUrl ? (
            <div className="flex flex-col gap-3 rounded-2xl border bg-muted/30 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="font-bold">این مقاله در یک منبع خارجی نگهداری می‌شود.</p>
                <p className="mt-1 truncate text-sm text-muted-foreground" dir="ltr">{item.externalUrl}</p>
              </div>
              <a href={item.externalUrl} target="_blank" rel="noopener noreferrer" className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-bold text-primary-foreground transition-colors hover:bg-primary/90">
                <Link2 className="size-4" />مشاهده منبع
              </a>
            </div>
          ) : (
            <Readable value={item.content} />
          )}
        </FormSection>
      </DetailShell>
    )
  }
}
export function TechnicalDocumentDetailPage() {
  const { id } = useParams(),
    q = useTechnicalDetail("documents", id),
    p = usePermissions(),
    transition = useTechnicalTransition("documents")
  return (
    <QueryContent query={q} errorTitle="دریافت سند ناموفق بود">
      {q.data ? <Document item={q.data} /> : null}
    </QueryContent>
  )
  function Document({ item }: { item: TechnicalDocument }) {
    const manage = p.includes("technical-document:manage"),
      approve = p.includes("technical-document:approve")
    return (
      <DetailShell
        kind="documents"
        title={item.title}
        description={item.description}
        icon={FileText}
        entity={item}
        canManage={manage}
        lifecycle={
          <TechnicalStatusBadge
            status={item.status}
            presentation={documentPresentation}
          />
        }
      >
        <LifecycleActions
          targets={documentTransitions[item.status]}
          presentation={documentPresentation}
          pending={transition.isPending}
          canTarget={(t: DocumentStatus) =>
            ["APPROVED", "ACTIVE", "SUPERSEDED"].includes(t) ? approve : manage
          }
          getTargetBlockReason={(target: DocumentStatus) =>
            ["IN_REVIEW", "APPROVED"].includes(target) &&
            (!item.versions?.[0]?.attachment || item.versions[0].attachment.deletedAt)
              ? "ابتدا یک نسخه دارای فایل بارگذاری کنید."
              : undefined
          }
          onTransition={async (status, reason) => {
            await transition.mutateAsync({
              id: item.id,
              status,
              revision: item.revision,
              reason,
            })
          }}
        />
        {transition.error ? <TenderTransitionError error={transition.error} /> : null}
        <FormSection title="حاکمیت و ارتباطات">
          <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Meta label="نوع سند" value={item.documentType} />
            <Meta label="محرمانگی" value={
              item.confidentiality === "INTERNAL" ? "داخلی" :
                item.confidentiality === "CONFIDENTIAL" ? "محرمانه" : "محدود"
            } />
            <Meta label="مالک سند" value={relationName(item.owner)} />
            <Meta label="محصول" value={relationName(item.product)} />
            <Meta label="انتشار" value={relationName(item.release)} />
            <Meta label="شرکت" value={relationName(item.company)} />
            <Meta label="فرصت" value={relationName(item.opportunity)} />
            <Meta label="تاریخ اثر" value={faDate(item.effectiveFrom)} />
            <Meta label="انقضا" value={faDate(item.expiresAt)} />
          </dl>
        </FormSection>
        <LinkedCustomerRequests requests={item.customerRequests} />
        <DocumentVersions
          item={item}
          canManage={manage}
          canDownload={p.includes("attachment:view")}
        />
      </DetailShell>
    )
  }
}
function DocumentVersions({
  item,
  canManage,
  canDownload,
}: {
  item: TechnicalDocument
  canManage: boolean
  canDownload: boolean
}) {
  const canAddVersion = canManage && ["DRAFT", "IN_REVIEW"].includes(item.status)
  const [open, setOpen] = useState(false),
    [version, setVersion] = useState(""),
    [file, setFile] = useState<File>(),
    [progress, setProgress] = useState(0),
    [submitting, setSubmitting] = useState(false),
    queryClient = useQueryClient()
  async function download(attachment: NonNullable<DocumentVersion["attachment"]>) {
    try {
      await downloadAttachment(attachment.id, attachment.originalFileName)
    } catch {
      toast.error("دانلود فایل انجام نشد.")
    }
  }
  async function preview(attachment: NonNullable<DocumentVersion["attachment"]>) {
    try {
      await previewAttachment(attachment.id)
    } catch {
      toast.error("نمایش فایل انجام نشد.")
    }
  }
  return (
    <FormSection
      title="نسخه‌ها و فایل سند"
      description="هر نسخه با فایل اصلی خود ثبت می‌شود و تاریخچه نسخه‌های قبلی باقی می‌ماند."
      actions={
        canAddVersion ? (
          <Button
            size="sm"
            onClick={() => setOpen(true)}
          >
            <Plus className="size-4" />
            نسخه جدید
          </Button>
        ) : null
      }
    >
      {!canAddVersion && canManage ? (
        <p className="mb-3 rounded-xl bg-muted/60 p-3 text-xs leading-6 text-muted-foreground">
          تاریخچه این سند قفل شده است. نسخه جدید فقط در وضعیت پیش‌نویس یا در حال بازبینی ثبت می‌شود.
        </p>
      ) : null}
      {item.versions?.length ? (
        <div className="grid gap-3">
          {item.versions.map((v) => (
            <article
              key={v.id}
              className="flex min-w-0 flex-col gap-3 rounded-2xl border border-[var(--app-divider)] p-4 sm:flex-row sm:items-center"
            >
              <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-[var(--app-primary-soft)] text-[var(--app-primary)]">
                <FileText className="size-5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <b dir="ltr">نسخه {v.version}</b>
                  <StatusBadge tone={v.approvedAt ? "success" : "neutral"} dot={false}>
                    {v.approvedAt ? "تأییدشده" : "در انتظار تأیید"}
                  </StatusBadge>
                </div>
                <p className="mt-1 truncate text-xs text-muted-foreground">
                  {v.attachment && !v.attachment.deletedAt
                    ? v.attachment.originalFileName
                    : "فایل این نسخه در دسترس نیست"}
                  {v.attachment && !v.attachment.deletedAt
                    ? ` · ${formatBytes(v.attachment.sizeBytes)}`
                    : ""}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  ثبت در {faDate(v.createdAt)}
                  {v.createdBy ? ` · توسط ${relationName(v.createdBy)}` : ""}
                </p>
              </div>
              {v.attachment && !v.attachment.deletedAt && canDownload ? (
                <EntityRowActions actions={[
                  {
                    id: "preview",
                    label: "مشاهده فایل نسخه",
                    icon: Eye,
                    visible: canPreviewAttachment(v.attachment.mimeType),
                    onClick: () => preview(v.attachment!),
                  },
                  {
                    id: "download",
                    label: "دانلود فایل نسخه",
                    icon: Download,
                    onClick: () => download(v.attachment!),
                  },
                ]} />
              ) : null}
            </article>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={FileText}
          title="نسخه‌ای ثبت نشده"
          description="نسخه‌ها بدون بازنویسی تاریخچه سند ثبت می‌شوند."
        />
      )}
      <ResponsiveModal
        open={open}
        onClose={() => {
          if (!submitting) {
            setOpen(false)
            setVersion("")
            setFile(undefined)
            setProgress(0)
          }
        }}
        title="بارگذاری نسخه جدید"
        description="شماره نسخه و فایل اصلی سند را انتخاب کنید."
        icon={UploadCloud}
      >
        <form
          className="grid gap-4"
          onSubmit={async (e) => {
            e.preventDefault()
            if (!file || !version.trim()) return
            setSubmitting(true)
            try {
              await technicalApi.documents.uploadVersion(item.id, {
                version,
                file,
                onProgress: setProgress,
              })
              await queryClient.invalidateQueries({ queryKey: technicalKeys.detail("documents", item.id) })
              toast.success("نسخه و فایل سند با موفقیت ثبت شد.")
              setVersion("")
              setFile(undefined)
              setProgress(0)
              setOpen(false)
            } catch (error) {
              toast.error(getApiErrorMessage(error, "بارگذاری نسخه انجام نشد."))
            } finally {
              setSubmitting(false)
            }
          }}
        >
          <FormField label="شماره نسخه" required>
            {(props) => <Input
              {...props}
              value={version}
              onChange={(e) => setVersion(e.target.value)}
            />}
          </FormField>
          <FormField label="فایل نسخه" required>
            {(props) => <Input
              {...props}
              type="file"
              accept={ATTACHMENT_ACCEPT}
              onChange={(e) => setFile(e.target.files?.[0])}
            />}
          </FormField>
          <p className="text-xs text-muted-foreground">
            حداکثر حجم فایل ۲۵ مگابایت است. فرمت‌های PDF، Word، Excel، تصویر و فایل متنی پشتیبانی می‌شوند.
          </p>
          {submitting ? (
            <div className="grid gap-1" aria-live="polite">
              <div className="h-2 overflow-hidden rounded-full bg-muted">
                <div className="h-full bg-primary transition-[width]" style={{ width: `${progress}%` }} />
              </div>
              <span className="text-xs text-muted-foreground">{progress.toLocaleString("fa-IR")}٪ بارگذاری شده</span>
            </div>
          ) : null}
          <FormActions onCancel={() => setOpen(false)} pending={submitting} disabled={!version.trim() || !file} submitLabel="بارگذاری و ثبت نسخه" />
        </form>
      </ResponsiveModal>
    </FormSection>
  )
}
export function TechnicalResourceDetailPage() {
  const { id } = useParams(),
    q = useTechnicalDetail("resources", id),
    p = usePermissions()
  return (
    <QueryContent query={q} errorTitle="دریافت منبع ناموفق بود">
      {q.data ? (
        <DetailShell
          kind="resources"
          title={q.data.title}
          description={q.data.description}
          icon={FolderOpen}
          entity={q.data}
          canManage={p.includes("technical-resource:manage")}
          lifecycle={
            <TechnicalStatusBadge
              status={q.data.status}
              presentation={resourcePresentation}
            />
          }
        >
          <FormSection title="مشخصات منبع">
            <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <Meta
                label="نوع"
                value={resourceTypeLabels[q.data.resourceType]}
              />
              <Meta label="نسخه" value={q.data.version} />
              <Meta
                label="Checksum"
                value={<span dir="ltr">{q.data.checksum || "—"}</span>}
              />
              <Meta label="محصول" value={relationName(q.data.product)} />
              <Meta label="انتشار" value={relationName(q.data.release)} />
              <Meta label="مالک" value={relationName(q.data.owner)} />
              <Meta label="فایل‌ها و لینک‌ها" value={(q.data.artifactCount ?? 0).toLocaleString("fa-IR")} />
              <Meta label="آخرین تغییر" value={faDate(q.data.updatedAt)} />
            </dl>
            {q.data.url ? (
              <a
                className="mt-4 inline-flex text-primary underline"
                href={q.data.url}
                target="_blank"
                rel="noreferrer"
              >
                باز کردن منبع خارجی
              </a>
            ) : null}
          </FormSection>
          <ArtifactPanel entityId={q.data.id} entityType="TECHNICAL_RESOURCE" title="فایل‌ها و لینک‌های منبع" />
        </DetailShell>
      ) : null}
    </QueryContent>
  )
}
export function TechnicalTenderDetailPage() {
  const { id } = useParams(),
    q = useTechnicalDetail("tenders", id),
    p = usePermissions(),
    transition = useTechnicalTransition("tenders")
  return (
    <QueryContent query={q} errorTitle="دریافت مناقصه ناموفق بود">
      {q.data ? <TenderDetail item={q.data} /> : null}
    </QueryContent>
  )
  function TenderDetail({ item }: { item: Tender }) {
    const manage = p.includes("technical-tender:manage"),
      submit = p.includes("technical-tender:submit"),
      close = p.includes("technical-tender:close")
    const canTransitionTo = (target: TenderStatus) =>
      target === "SUBMITTED"
        ? submit
        : ["WON", "LOST", "CANCELLED", "ARCHIVED"].includes(target)
          ? close
          : manage
    const hasAvailableTransition = tenderTransitions[item.status].some(canTransitionTo)
    return (
      <DetailShell
        kind="tenders"
        title={item.title}
        description={item.referenceNumber || item.description}
        icon={Gavel}
        entity={item}
        canManage={manage}
        lifecycle={
          <>
            <TechnicalStatusBadge
              status={item.status}
              presentation={tenderPresentation}
            />
            <span className="text-sm">{tenderTypeLabels[item.tenderType]}</span>
          </>
        }
      >
        <TenderProcessGuide tender={item} />
        <FormSection
          title="تغییر مرحله مناقصه"
          description="فقط مرحله‌های مجاز بعدی نمایش داده می‌شوند. بازگشت برای اصلاح و همچنین لغو یا ثبت نتیجه «از دست رفته» به دلیل نیاز دارد."
        >
          <LifecycleActions
            targets={tenderTransitions[item.status]}
            presentation={tenderPresentation}
            pending={transition.isPending}
            canTarget={canTransitionTo}
            getTargetBlockReason={(target: TenderStatus) => {
              if (item.status === "QUALIFICATION" && target === "PREPARING") {
                if (item.bidDecision !== "BID") return "ابتدا تصمیم شرکت را روی «شرکت می‌کنیم» قرار دهید."
                if (!["GO", "CONDITIONAL_GO"].includes(item.qualificationDecision)) return "ابتدا نتیجه ارزیابی را روی «ادامه» یا «ادامه مشروط» قرار دهید."
              }
              if (item.status === "TECHNICAL_REVIEW" && target === "COMMERCIAL_REVIEW" && item.readiness?.checks.technicalReview.status !== "APPROVED") return "تأیید فنی هنوز ثبت نشده است."
              if (["READY_FOR_SUBMISSION", "SUBMITTED"].includes(target) && !item.readiness?.overallReady) return "موانع بخش آمادگی ارسال را برطرف کنید."
              return undefined
            }}
            requiresReason={(target: TenderStatus) =>
              target === "LOST" ||
              target === "CANCELLED" ||
              (item.status === "TECHNICAL_REVIEW" && target === "PREPARING") ||
              (item.status === "COMMERCIAL_REVIEW" && target === "TECHNICAL_REVIEW") ||
              (item.status === "READY_FOR_SUBMISSION" && target === "COMMERCIAL_REVIEW")
            }
            onTransition={async (status, reason) => {
              await transition.mutateAsync({
                id: item.id,
                status,
                revision: item.revision,
                reason,
              })
            }}
          />
          {!hasAvailableTransition ? <p className="text-sm leading-6 text-muted-foreground">در وضعیت فعلی اقدامی متناسب با دسترسی‌های شما وجود ندارد. مسئول مرحله یا مدیر دسترسی‌ها باید ادامه فرایند را انجام دهد.</p> : null}
          {transition.error ? <div className="mt-3"><TenderTransitionError error={transition.error} /></div> : null}
        </FormSection>
        <div id="tender-overview" className="scroll-mt-28">
        <FormSection title="نمای کلی و روابط CRM">
          <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Meta label="شرکت" value={relationName(item.company)} />
            <Meta label="فرصت" value={relationName(item.opportunity)} />
            <Meta label="تیم" value={relationName(item.team)} />
            <Meta label="مالک" value={relationName(item.owner)} />
            <Meta label="مسئول فنی" value={relationName(item.technicalLead)} />
            <Meta label="مسئول تجاری" value={relationName(item.commercialLead)} />
            <Meta
              label="ارزش"
              value={
                item.estimatedValue
                  ? `${Number(item.estimatedValue).toLocaleString("fa-IR")} ${item.currency || ""}`
                  : "—"
              }
            />
            <Meta
              label="احتمال"
              value={
                item.probability == null
                  ? "—"
                  : `${item.probability.toLocaleString("fa-IR")}٪`
              }
            />
          </dl>
          <Readable value={item.description} />
        </FormSection>
        </div>
        <FormSection title="زمان‌بندی">
          <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
            <Meta label="مهلت ارسال" value={faDate(item.submissionDeadline)} />
            <Meta label="مهلت فنی" value={faDate(item.technicalDeadline)} />
            <Meta
              label="تصمیم مورد انتظار"
              value={faDate(item.expectedDecisionDate)}
            />
            <Meta label="زمان ارسال واقعی" value={faDate(item.submittedAt)} />
            <Meta label="زمان بسته‌شدن" value={faDate(item.closedAt)} />
          </dl>
          {item.resultReason ? <p className="mt-3 rounded-xl border p-3 text-sm"><b>دلیل نتیجه:</b> {item.resultReason}</p> : null}
        </FormSection>
        <TenderWorkflowPanels tender={item} permissions={p} />
        <div id="tender-requirements" className="scroll-mt-28"><Requirements tender={item} canManage={manage} /></div>
        <div id="tender-deliverables" className="scroll-mt-28"><Deliverables tender={item} canManage={manage} /></div>
      </DetailShell>
    )
  }
}
function formatBytes(value: number) {
  if (value < 1024) return `${value.toLocaleString("fa-IR")} بایت`
  if (value < 1024 ** 2) return `${(value / 1024).toLocaleString("fa-IR", { maximumFractionDigits: 1 })} KB`
  return `${(value / 1024 ** 2).toLocaleString("fa-IR", { maximumFractionDigits: 1 })} MB`
}
function TenderTransitionError({ error }: { error: unknown }) {
  const response = (error as { response?: { data?: { error?: { details?: { blockers?: Array<{ code: string; count?: number }> }; message?: string }; details?: { blockers?: Array<{ code: string; count?: number }> }; message?: string } } })?.response?.data
  const payload = response?.error ?? response
  const blockers = payload?.details?.blockers
  return <div role="alert" className="rounded-xl border border-destructive/40 bg-destructive/5 p-4 text-sm">
    <b>امکان انجام این تغییر وجود ندارد.</b>
    {blockers?.length ? <ul className="mt-2 grid gap-1">{blockers.map((issue) => <li key={issue.code}>• {readinessIssueLabel(issue)}</li>)}</ul> : <p className="mt-2">{payload?.message || (error instanceof Error ? error.message : "خطای ناشناخته")}</p>}
  </div>
}
const readinessLabels: Record<string, string> = {
  MANDATORY_REQUIREMENTS_INCOMPLETE: "الزامات الزامی تکمیل نشده‌اند",
  MANDATORY_REQUIREMENTS_UNASSIGNED: "الزامات الزامی بدون مسئول هستند",
  REQUIRED_DELIVERABLES_INCOMPLETE: "اقلام تحویلی الزامی کامل نیستند",
  TENDER_BID_DECISION_REQUIRED: "تصمیم شرکت در مناقصه هنوز «شرکت می‌کنیم» نیست",
  TENDER_QUALIFICATION_APPROVAL_REQUIRED: "ارزیابی اولیه هنوز مجوز ادامه نداده است",
  TECHNICAL_REVIEW_NOT_APPROVED: "بازبینی فنی تأیید نشده است",
  COMMERCIAL_REVIEW_NOT_APPROVED: "بازبینی تجاری تأیید نشده است",
  REQUIRED_TENDER_FIELDS_INCOMPLETE: "اطلاعات ضروری مناقصه ناقص است",
  TENDER_DEADLINE_PASSED: "مهلت ارسال گذشته است",
  REQUIREMENT_DUE_AFTER_SUBMISSION: "مهلت برخی الزامات بعد از مهلت ارسال است",
  REQUIREMENTS_OVERDUE: "برخی الزامات سررسید گذشته‌اند",
  REQUIREMENT_DEPENDENCIES_UNRESOLVED: "وابستگی برخی الزامات هنوز برآورده نشده است",
  GO_WITH_UNSATISFIED_REQUIREMENTS: "تصمیم ادامه با الزامات حیاتی برآورده‌نشده ثبت شده است",
}
const tenderRequiredFieldLabels: Record<string, string> = {
  title: "عنوان",
  ownerId: "مالک",
  tenderType: "نوع مناقصه",
  companyId: "شرکت",
  submissionDeadline: "مهلت ارسال",
}
function readinessIssueLabel(issue: { code: string; count?: number; fields?: string[] }) {
  const count = issue.count ? ` (${issue.count.toLocaleString("fa-IR")})` : ""
  const fields = issue.fields?.length
    ? `: ${issue.fields.map((field) => tenderRequiredFieldLabels[field] ?? field).join("، ")}`
    : ""
  return `${readinessLabels[issue.code] ?? issue.code}${count}${fields}`
}
function tenderEventLabel(action: string) {
  const exact: Record<string, string> = {
    "technical-tender.created": "مناقصه ایجاد شد",
    "technical-tender.updated": "اطلاعات مناقصه ویرایش شد",
    "technical-tender.qualification-updated": "ارزیابی صلاحیت و تصمیم مناقصه تغییر کرد",
    "technical-tender.transitioned": "مرحله گردش کار تغییر کرد",
    "technical-tender.submitted": "مناقصه ارسال شد",
    "technical-tender.won": "مناقصه برنده شد",
    "technical-tender.lost": "مناقصه از دست رفت",
    "technical-tender.cancelled": "مناقصه لغو شد",
    "technical-tender.archived": "مناقصه بایگانی شد",
  }
  if (exact[action]) return exact[action]
  if (action.includes("review-technical-requested")) return "بازبینی فنی درخواست شد"
  if (action.includes("review-commercial-requested")) return "بازبینی تجاری درخواست شد"
  if (action.includes("review-technical-approved")) return "بازبینی فنی تأیید شد"
  if (action.includes("review-commercial-approved")) return "بازبینی تجاری تأیید شد"
  if (action.includes("review-technical-rejected")) return "بازبینی فنی رد شد"
  if (action.includes("review-commercial-rejected")) return "بازبینی تجاری رد شد"
  return action
}
function TenderWorkflowPanels({ tender, permissions }: { tender: Tender; permissions: string[] }) {
  const workflow = useTenderWorkflow(tender.id), mutations = useTenderWorkflowMutations(tender.id)
  const [dialog, setDialog] = useState<{ type: TenderReviewType; reviewId?: string; status?: "APPROVED" | "REJECTED" }>()
  const [qualificationOpen, setQualificationOpen] = useState(false)
  const [bidSearch, setBidSearch] = useState(""), [decisionSearch, setDecisionSearch] = useState("")
  const [qualification, setQualification] = useState({
    bidDecision: tender.bidDecision,
    qualificationDecision: tender.qualificationDecision,
    fitScore: tender.fitScore?.toString() ?? "",
    riskScore: tender.riskScore?.toString() ?? "",
    feasibilityScore: tender.feasibilityScore?.toString() ?? "",
    fitNotes: tender.fitNotes ?? "",
    riskNotes: tender.riskNotes ?? "",
    feasibilityNotes: tender.feasibilityNotes ?? "",
    qualificationSummary: tender.qualificationSummary ?? "",
    qualificationConditions: tender.qualificationConditions ?? "",
    decisionReason: tender.decisionReason ?? "",
  })
  const [comment, setComment] = useState(""), [reviewerId, setReviewerId] = useState("")
  const readiness = workflow.readiness.data ?? tender.readiness
  const latest = (type: TenderReviewType) => workflow.reviews.data?.find((r) => r.type === type)
  const reviewLabel: Record<string, string> = { NOT_STARTED: "شروع نشده", PENDING: "در انتظار", APPROVED: "تأیید شده", REJECTED: "رد شده", CANCELLED: "لغو شده" }
  const qualificationNotes = ([['تناسب', tender.fitNotes], ['ریسک', tender.riskNotes], ['امکان‌پذیری', tender.feasibilityNotes]] as const).filter(([, value]) => Boolean(value))
  return <>
    <div id="tender-qualification" className="scroll-mt-28">
    <FormSection title="ارزیابی و تصمیم مناقصه" description="در این گام مشخص می‌کنید آیا شرکت در مناقصه منطقی و امکان‌پذیر است. برای ورود به آماده‌سازی، تصمیم شرکت باید «شرکت می‌کنیم» و نتیجه نهایی «ادامه» یا «ادامه مشروط» باشد." actions={permissions.includes("technical-tender:manage") ? <Button size="sm" variant="outline" onClick={() => { mutations.saveQualification.reset(); setQualificationOpen(true) }}><Edit3 className="size-4" />ویرایش ارزیابی</Button> : null}>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Meta label="تصمیم شرکت در مناقصه" value={({ UNDECIDED: "تصمیم‌گیری نشده", BID: "شرکت می‌کنیم", NO_BID: "شرکت نمی‌کنیم" } as Record<string, string>)[tender.bidDecision]} />
        <Meta label="تصمیم نهایی" value={({ PENDING: "در انتظار", GO: "ادامه", CONDITIONAL_GO: "ادامه مشروط", NO_GO: "عدم ادامه" } as Record<string, string>)[tender.qualificationDecision]} />
        <Meta label="تناسب" value={tender.fitScore == null ? "—" : `${tender.fitScore.toLocaleString("fa-IR")} از ۱۰۰`} />
        <Meta label="ریسک (بیشتر = پرریسک‌تر)" value={tender.riskScore == null ? "—" : `${tender.riskScore.toLocaleString("fa-IR")} از ۱۰۰`} />
        <Meta label="امکان‌پذیری" value={tender.feasibilityScore == null ? "—" : `${tender.feasibilityScore.toLocaleString("fa-IR")} از ۱۰۰`} />
      </div>
      {tender.qualificationSummary ? <p className="mt-3 rounded-xl border p-3 text-sm">{tender.qualificationSummary}</p> : null}
      {qualificationNotes.length ? <dl className="mt-3 grid gap-2 md:grid-cols-3">{qualificationNotes.map(([label, value]) => <Meta key={label} label={`یادداشت ${label}`} value={value} />)}</dl> : null}
      {tender.qualificationConditions ? <p className="mt-2 rounded-xl bg-[var(--warning-light)] p-3 text-sm dark:bg-[var(--warning-light)]/20"><b>شرایط:</b> {tender.qualificationConditions}</p> : null}
      {tender.decisionReason ? <p className="mt-2 text-sm text-muted-foreground"><b>دلیل تصمیم:</b> {tender.decisionReason}</p> : null}
    </FormSection>
    </div>
    <div id="tender-readiness" className="scroll-mt-28">
    <FormSection title="آمادگی ارسال" description="این کنترل به‌صورت خودکار از روی اطلاعات مناقصه، الزامات، مدارک و دو تأییدیه محاسبه می‌شود.">
      {readiness ? <div className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(18rem,1fr)]">
        <div className={`rounded-2xl border p-4 ${readiness.overallReady ? "border-[var(--success)]/25 bg-[var(--success-soft)]/60 dark:bg-[var(--success-soft)]/20" : "border-[var(--warning)]/25 bg-[var(--warning-light)]/60 dark:bg-[var(--warning-light)]/20"}`}>
          <div className="flex items-center gap-2 font-black">{readiness.overallReady ? <CheckCircle2 className="size-5 text-[var(--success)]" /> : <AlertTriangle className="size-5 text-[var(--warning-foreground)]" />}{readiness.overallReady ? "آماده ارسال" : "آماده ارسال نیست"}</div>
          <ul className="mt-3 grid gap-2 text-sm" aria-label="موانع آمادگی ارسال">
            {readiness.blockers.map((issue) => <li key={issue.code} className="flex gap-2"><span className="font-black text-[var(--destructive-foreground)]" aria-hidden>×</span><span>{readinessIssueLabel(issue)}</span></li>)}
            {readiness.warnings.map((issue) => <li key={issue.code} className="flex gap-2"><span className="font-black text-[var(--warning-foreground)]" aria-hidden>!</span><span>{readinessIssueLabel(issue)} <span className="text-muted-foreground">(هشدار)</span></span></li>)}
            {readiness.overallReady ? <li>تمام کنترل‌های الزامی با موفقیت عبور کرده‌اند.</li> : null}
          </ul>
        </div>
        <dl className="grid grid-cols-2 gap-2 text-sm">
          <Meta label="الزامات الزامی" value={`${readiness.checks.mandatoryRequirements.satisfied.toLocaleString("fa-IR")} از ${readiness.checks.mandatoryRequirements.total.toLocaleString("fa-IR")}`} />
          <Meta label="الزامات مسدود" value={readiness.checks.requirements.blocked.toLocaleString("fa-IR")} />
          <Meta label="تحویلی کامل" value={`${readiness.checks.deliverables.completedRequired.toLocaleString("fa-IR")} از ${readiness.checks.deliverables.required.toLocaleString("fa-IR")}`} />
          <Meta label="سررسید گذشته" value={readiness.checks.requirements.overdue.toLocaleString("fa-IR")} />
        </dl>
      </div> : <p className="text-sm text-muted-foreground">در حال محاسبه آمادگی…</p>}
    </FormSection>
    </div>
    <div id="tender-reviews" className="scroll-mt-28">
    <FormSection title="تأییدیه‌های فنی و تجاری" description="هر تأییدیه فقط در مرحله خودش فعال می‌شود: ابتدا تأیید فنی و سپس تأیید تجاری. انتخاب بازبین، ارسال درخواست و ثبت نتیجه همگی در همین بخش انجام می‌شوند.">
      <div className="grid gap-3 md:grid-cols-2">{(["TECHNICAL", "COMMERCIAL"] as TenderReviewType[]).map((type) => {
        const review = latest(type), allowed = permissions.includes(type === "TECHNICAL" ? "technical-tender:review-technical" : "technical-tender:review-commercial"), inStage = tender.status === (type === "TECHNICAL" ? "TECHNICAL_REVIEW" : "COMMERCIAL_REVIEW")
        const permissionLabel = type === "TECHNICAL" ? "بازبینی فنی مناقصه" : "بازبینی تجاری مناقصه"
        return <article key={type} className="rounded-2xl border p-4">
          <div className="flex flex-wrap items-center justify-between gap-2"><b>{type === "TECHNICAL" ? "بازبینی فنی" : "بازبینی تجاری"}</b><span className="rounded-full border px-2 py-1 text-xs font-bold">{reviewLabel[review?.status ?? "NOT_STARTED"]}</span></div>
          <dl className="mt-3 grid gap-2 text-sm"><div>بازبین: {relationName(review?.reviewer)}</div><div>درخواست: {faDate(review?.requestedAt)}</div><div>تصمیم: {faDate(review?.reviewedAt)}</div>{review?.comment ? <div>توضیح: {review.comment}</div> : null}</dl>
          {allowed && inStage ? <div className="mt-4 flex flex-wrap gap-2">{!review || review.status !== "PENDING" ? <Button size="sm" variant="outline" onClick={() => { mutations.requestReview.reset(); mutations.decideReview.reset(); setDialog({ type }); setComment(""); setReviewerId("") }}>درخواست بازبینی</Button> : <><Button size="sm" onClick={() => { mutations.requestReview.reset(); mutations.decideReview.reset(); setDialog({ type, reviewId: review.id, status: "APPROVED" }); setComment("") }}>تأیید</Button><Button size="sm" variant="destructive" onClick={() => { mutations.requestReview.reset(); mutations.decideReview.reset(); setDialog({ type, reviewId: review.id, status: "REJECTED" }); setComment("") }}>رد</Button></>}</div> : null}
          {!inStage ? <p className="mt-4 rounded-xl bg-muted/50 p-3 text-xs leading-5 text-muted-foreground">این بخش پس از ورود مناقصه به مرحله «{type === "TECHNICAL" ? "بازبینی فنی" : "بازبینی تجاری"}» فعال می‌شود.</p> : !allowed ? <p className="mt-4 rounded-xl bg-[var(--warning-light)] p-3 text-xs leading-5 text-[var(--warning-foreground)] dark:bg-[var(--warning-light)]/20 dark:text-[var(--warning-foreground)]">برای اقدام، دسترسی «{permissionLabel}» لازم است.</p> : review?.status === "PENDING" ? <p className="mt-3 text-xs text-muted-foreground">درخواست ارسال شده و اکنون باید تأیید یا رد شود.</p> : null}
        </article>
      })}</div>
    </FormSection>
    </div>
    <FormSection title="تاریخچه گردش کار">
      {workflow.history.data?.length ? <ol className="grid gap-2">{workflow.history.data.map((event) => <li key={event.id} className="flex flex-col gap-1 rounded-xl border p-3 text-sm sm:flex-row sm:items-center sm:justify-between"><span>{tenderEventLabel(event.action)}</span><span className="text-muted-foreground">{faDate(event.createdAt)}</span></li>)}</ol> : <p className="text-sm text-muted-foreground">رویدادی ثبت نشده است.</p>}
    </FormSection>
    <ResponsiveModal open={Boolean(dialog)} onClose={() => setDialog(undefined)} title={dialog?.reviewId ? (dialog.status === "APPROVED" ? "تأیید بازبینی" : "رد بازبینی") : "درخواست بازبینی"}>
      <form className="grid gap-3" onSubmit={async (e) => { e.preventDefault(); if (!dialog) return; try { if (dialog.reviewId && dialog.status) await mutations.decideReview.mutateAsync({ reviewId: dialog.reviewId, status: dialog.status, comment: comment || undefined, revision: tender.revision }); else await mutations.requestReview.mutateAsync({ type: dialog.type, reviewerId: reviewerId || undefined, comment: comment || undefined, revision: tender.revision }); setDialog(undefined) } catch { /* Mutation error is rendered below. */ } }}>
        {!dialog?.reviewId ? <label className="grid gap-1">بازبین<ScopedUserSelect value={reviewerId} onChange={(value) => setReviewerId(value || "")} ariaLabel="بازبین مناقصه" required /><span className="text-xs leading-5 text-muted-foreground">درخواست برای این فرد ثبت می‌شود و اعلان دریافت خواهد کرد.</span></label> : null}
        <FormField label="توضیح" required={dialog?.status === "REJECTED"} optional={dialog?.status !== "REJECTED"}>{(props) => <Textarea {...props} className="min-h-28" placeholder={dialog?.status === "REJECTED" ? "دلیل رد و اصلاحات موردنیاز را بنویسید" : "توضیح اختیاری برای بازبین یا نتیجه بررسی"} value={comment} onChange={(e) => setComment(e.target.value)} />}</FormField>
        {mutations.requestReview.error || mutations.decideReview.error ? <p role="alert" className="text-sm text-[var(--destructive-foreground)]">{getApiErrorMessage(mutations.requestReview.error || mutations.decideReview.error, "ثبت بازبینی انجام نشد.")}</p> : null}
        <FormActions onCancel={() => setDialog(undefined)} pending={mutations.requestReview.isPending || mutations.decideReview.isPending} disabled={(!dialog?.reviewId && !reviewerId) || (dialog?.status === "REJECTED" && !comment.trim())} submitLabel={dialog?.reviewId ? "ثبت نتیجه بازبینی" : "ارسال درخواست بازبینی"} />
      </form>
    </ResponsiveModal>
    <ResponsiveModal open={qualificationOpen} onClose={() => setQualificationOpen(false)} title="ارزیابی صلاحیت مناقصه">
      <form className="grid gap-3" onSubmit={async (e) => { e.preventDefault(); try { await mutations.saveQualification.mutateAsync({
        bidDecision: qualification.bidDecision,
        qualificationDecision: qualification.qualificationDecision,
        fitScore: qualification.fitScore === "" ? undefined : Number(qualification.fitScore),
        riskScore: qualification.riskScore === "" ? undefined : Number(qualification.riskScore),
        feasibilityScore: qualification.feasibilityScore === "" ? undefined : Number(qualification.feasibilityScore),
        fitNotes: qualification.fitNotes || undefined,
        riskNotes: qualification.riskNotes || undefined,
        feasibilityNotes: qualification.feasibilityNotes || undefined,
        qualificationSummary: qualification.qualificationSummary || undefined,
        qualificationConditions: qualification.qualificationConditions || undefined,
        decisionReason: qualification.decisionReason || undefined,
        revision: tender.revision,
      }); setQualificationOpen(false) } catch { /* Mutation error is rendered below. */ } }}>
        <div className="grid gap-3 sm:grid-cols-2">
          <label>تصمیم شرکت<SearchableOptionSelect value={qualification.bidDecision} onChange={(value) => setQualification({ ...qualification, bidDecision: (value || "UNDECIDED") as typeof qualification.bidDecision })} options={[{ id: "UNDECIDED", label: "تصمیم‌گیری نشده" }, { id: "BID", label: "شرکت می‌کنیم" }, { id: "NO_BID", label: "شرکت نمی‌کنیم" }].filter((x) => x.label.includes(bidSearch))} search={bidSearch} onSearchChange={setBidSearch} allowEmpty={false} ariaLabel="تصمیم شرکت در مناقصه" /></label>
          <label>تصمیم نهایی<SearchableOptionSelect value={qualification.qualificationDecision} onChange={(value) => setQualification({ ...qualification, qualificationDecision: (value || "PENDING") as typeof qualification.qualificationDecision })} options={[{ id: "PENDING", label: "در انتظار" }, { id: "GO", label: "ادامه" }, { id: "CONDITIONAL_GO", label: "ادامه مشروط" }, { id: "NO_GO", label: "عدم ادامه" }].filter((x) => x.label.includes(decisionSearch))} search={decisionSearch} onSearchChange={setDecisionSearch} allowEmpty={false} ariaLabel="تصمیم نهایی صلاحیت" /></label>
          <FormField label="امتیاز تناسب">{(props) => <Input {...props} type="number" min={0} max={100} value={qualification.fitScore} onChange={(e) => setQualification({ ...qualification, fitScore: e.target.value })} />}</FormField>
          <FormField label="امتیاز ریسک">{(props) => <Input {...props} type="number" min={0} max={100} value={qualification.riskScore} onChange={(e) => setQualification({ ...qualification, riskScore: e.target.value })} />}</FormField>
          <FormField label="امتیاز امکان‌پذیری">{(props) => <Input {...props} type="number" min={0} max={100} value={qualification.feasibilityScore} onChange={(e) => setQualification({ ...qualification, feasibilityScore: e.target.value })} />}</FormField>
        </div>
        <div className="grid gap-3 md:grid-cols-3">
          <FormField label="یادداشت تناسب">{(props) => <Textarea {...props} className="min-h-20" value={qualification.fitNotes} onChange={(e) => setQualification({ ...qualification, fitNotes: e.target.value })} />}</FormField>
          <FormField label="یادداشت ریسک">{(props) => <Textarea {...props} className="min-h-20" value={qualification.riskNotes} onChange={(e) => setQualification({ ...qualification, riskNotes: e.target.value })} />}</FormField>
          <FormField label="یادداشت امکان‌پذیری">{(props) => <Textarea {...props} className="min-h-20" value={qualification.feasibilityNotes} onChange={(e) => setQualification({ ...qualification, feasibilityNotes: e.target.value })} />}</FormField>
        </div>
        <FormField label="جمع‌بندی">{(props) => <Textarea {...props} value={qualification.qualificationSummary} onChange={(e) => setQualification({ ...qualification, qualificationSummary: e.target.value })} />}</FormField>
        {qualification.qualificationDecision === "CONDITIONAL_GO" ? <FormField label="شرایط ادامه" required>{(props) => <Textarea {...props} value={qualification.qualificationConditions} onChange={(e) => setQualification({ ...qualification, qualificationConditions: e.target.value })} />}</FormField> : null}
        {qualification.qualificationDecision === "NO_GO" || qualification.bidDecision === "NO_BID" ? <FormField label="دلیل تصمیم" required>{(props) => <Textarea {...props} value={qualification.decisionReason} onChange={(e) => setQualification({ ...qualification, decisionReason: e.target.value })} />}</FormField> : null}
        {mutations.saveQualification.error ? <p role="alert" className="text-sm text-[var(--destructive-foreground)]">{getApiErrorMessage(mutations.saveQualification.error, "ذخیره ارزیابی انجام نشد.")}</p> : null}
        <FormActions onCancel={() => setQualificationOpen(false)} pending={mutations.saveQualification.isPending} submitLabel="ذخیره ارزیابی" />
      </form>
    </ResponsiveModal>
  </>
}
function Requirements({
  tender,
  canManage,
}: {
  tender: Tender
  canManage: boolean
}) {
  const nav = useNavigate(), permissions = usePermissions()
  const q = useRequirements(tender.id),
    m = useRequirementMutations(tender.id),
    [editing, setEditing] = useState<TenderRequirement | null | undefined>(),
    [statusSearch, setStatusSearch] = useState(""),
    [filterStatus, setFilterStatus] = useState(""),
    [filterStatusSearch, setFilterStatusSearch] = useState(""),
    [filterOwner, setFilterOwner] = useState(""),
    [filterOwnerSearch, setFilterOwnerSearch] = useState(""),
    [filterMandatory, setFilterMandatory] = useState(""),
    [filterMandatorySearch, setFilterMandatorySearch] = useState(""),
    [filterOverdue, setFilterOverdue] = useState(false),
    [filterCategory, setFilterCategory] = useState(""),
    [filterSearch, setFilterSearch] = useState(""),
    [parentSearch, setParentSearch] = useState(""),
    [taskDialog, setTaskDialog] = useState<{ requirement: TenderRequirement; mode: "link" | "create" }>(),
    [taskSearch, setTaskSearch] = useState(""),
    [taskId, setTaskId] = useState(""),
    [taskTitle, setTaskTitle] = useState(""),
    [form, setForm] = useState<RequirementPayload>({
      title: "",
      mandatory: false,
      status: "OPEN",
    })
  const debouncedFilterOwnerSearch = useDebouncedValue(filterOwnerSearch, 250)
  const filterOwners = useQuery({ queryKey: ["technical-requirement-filter-owners", debouncedFilterOwnerSearch], queryFn: () => technicalLookups("users", debouncedFilterOwnerSearch) })
  const debouncedTaskSearch = useDebouncedValue(taskSearch, 250)
  const tasks = useQuery({ queryKey: ["technical-requirement-tasks", debouncedTaskSearch], queryFn: () => technicalLookups("tasks", debouncedTaskSearch), enabled: taskDialog?.mode === "link" })
  const [now] = useState(() => Date.now())
  const allRequirements = q.data ?? []
  const parentById = new Map(allRequirements.map((r) => [r.id, r.parentRequirementId]))
  const depth = (r: TenderRequirement) => { let value = 0, cursor = r.parentRequirementId, guard = 0; while (cursor && guard++ < 20) { value += 1; cursor = parentById.get(cursor) } return value }
  const orderedRequirements: TenderRequirement[] = []
  const appended = new Set<string>()
  const appendBranch = (parentId?: string | null) => allRequirements.filter((r) => (r.parentRequirementId || null) === (parentId || null)).forEach((r) => { if (appended.has(r.id)) return; appended.add(r.id); orderedRequirements.push(r); appendBranch(r.id) })
  appendBranch(null)
  allRequirements.forEach((r) => { if (!appended.has(r.id)) orderedRequirements.push(r) })
  const visibleRequirements = orderedRequirements.filter((r) =>
    (!filterStatus || r.status === filterStatus) &&
    (!filterOwner || r.ownerId === filterOwner) &&
    (!filterMandatory || r.mandatory === (filterMandatory === "true")) &&
    (!filterOverdue || (r.status !== "VERIFIED" && Boolean(r.dueDate) && new Date(r.dueDate!).getTime() < now)) &&
    (!filterCategory.trim() || (r.category ?? "").toLocaleLowerCase("fa").includes(filterCategory.trim().toLocaleLowerCase("fa"))),
  ).filter((r) => !filterSearch.trim() || [r.title, r.description, r.referenceId, r.section].some((value) => value?.toLocaleLowerCase("fa").includes(filterSearch.trim().toLocaleLowerCase("fa"))))
  function open(item?: TenderRequirement) {
    setEditing(item || null)
    setForm(
      item
        ? {
            title: item.title,
            category: item.category || "",
            description: item.description || "",
            section: item.section || "",
            page: item.page || "",
            referenceId: item.referenceId || "",
            notes: item.notes || "",
            parentRequirementId: item.parentRequirementId || "",
            dependencyIds: item.dependencies?.map((dependency) => dependency.dependsOnRequirementId) ?? [],
            mandatory: item.mandatory,
            ownerId: item.ownerId || "",
            dueDate: item.dueDate?.slice(0, 10) || "",
            response: item.response || "",
            blockedReason: item.blockedReason || "",
            status: item.status,
          }
        : { title: "", mandatory: false, status: "OPEN", dependencyIds: [] }
    )
  }
  return (
    <FormSection
      title="الزامات"
      actions={
        canManage ? (
          <Button size="sm" onClick={() => open()}>
            <Plus className="size-4" />
            الزام جدید
          </Button>
        ) : null
      }
    >
      <QueryContent query={q} errorTitle="دریافت الزامات ناموفق بود">
        {q.data?.length ? (
          <div className="grid gap-3">
            <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-8">
              <Meta label="کل" value={q.data.length.toLocaleString("fa-IR")} />
              <Meta label="الزامی" value={q.data.filter((r) => r.mandatory).length.toLocaleString("fa-IR")} />
              <Meta label="تأییدشده" value={q.data.filter((r) => r.status === "VERIFIED").length.toLocaleString("fa-IR")} />
              <Meta label="در جریان" value={q.data.filter((r) => r.status === "IN_PROGRESS").length.toLocaleString("fa-IR")} />
              <Meta label="مسدود" value={q.data.filter((r) => r.status === "BLOCKED").length.toLocaleString("fa-IR")} />
              <Meta label="بدون مسئول" value={q.data.filter((r) => !r.ownerId).length.toLocaleString("fa-IR")} />
              <Meta label="باز" value={q.data.filter((r) => r.status === "OPEN").length.toLocaleString("fa-IR")} />
              <Meta label="سررسید گذشته" value={q.data.filter((r) => r.status !== "VERIFIED" && r.dueDate && new Date(r.dueDate).getTime() < now).length.toLocaleString("fa-IR")} />
            </dl>
            <div className="grid gap-2 rounded-xl border p-3 sm:grid-cols-2 xl:grid-cols-6">
              <Input value={filterSearch} onChange={(e) => setFilterSearch(e.target.value)} placeholder="جستجو در الزامات" aria-label="جستجوی الزام" />
              <SearchableOptionSelect value={filterStatus} onChange={(value) => setFilterStatus(value || "")} options={Object.entries(requirementPresentation.label).filter(([, label]) => label.includes(filterStatusSearch.trim())).map(([id, label]) => ({ id, label }))} search={filterStatusSearch} onSearchChange={setFilterStatusSearch} placeholder="همه وضعیت‌ها" ariaLabel="فیلتر وضعیت الزام" />
              <SearchableOptionSelect value={filterOwner} onChange={(value) => setFilterOwner(value || "")} options={filterOwners.data ?? []} search={filterOwnerSearch} onSearchChange={setFilterOwnerSearch} loading={filterOwners.isLoading || filterOwners.isFetching} placeholder="همه مسئولان" ariaLabel="فیلتر مسئول الزام" />
              <SearchableOptionSelect value={filterMandatory} onChange={(value) => setFilterMandatory(value || "")} options={[{ id: "true", label: "فقط الزامی" }, { id: "false", label: "فقط اختیاری" }].filter((option) => option.label.includes(filterMandatorySearch.trim()))} search={filterMandatorySearch} onSearchChange={setFilterMandatorySearch} placeholder="الزامی و اختیاری" ariaLabel="فیلتر الزامی بودن" />
              <Input value={filterCategory} onChange={(e) => setFilterCategory(e.target.value)} placeholder="فیلتر دسته‌بندی" aria-label="فیلتر دسته‌بندی الزام" />
              <label className="flex min-h-11 items-center gap-2 rounded-xl border px-3"><Checkbox checked={filterOverdue} onChange={(e) => setFilterOverdue(e.target.checked)} />فقط سررسید گذشته</label>
            </div>
            {visibleRequirements.map((r) => (
              <article
                key={r.id}
                className="grid gap-3 rounded-xl border p-3 lg:grid-cols-[1fr_auto]"
              >
                <div style={{ paddingInlineStart: `${Math.min(depth(r), 6) * 1.25}rem` }}>
                  <div className="flex flex-wrap items-center gap-2">
                    <b>{depth(r) ? "↳ " : ""}{r.title}</b>
                    {r.mandatory ? (
                      <span className="rounded-full border border-destructive px-2 py-0.5 text-xs font-bold text-[var(--destructive-foreground)]">
                        الزامی
                      </span>
                    ) : null}
                    <TechnicalStatusBadge
                      status={r.status}
                      presentation={requirementPresentation}
                    />
                  </div>
                  <p className="mt-2 text-sm text-muted-foreground">
                    {r.description || "بدون توضیح"}
                  </p>
                  <div className="mt-2 text-xs">
                    مرجع: {r.referenceId || "—"} · بخش/صفحه: {[r.section, r.page].filter(Boolean).join(" / ") || "—"} · مسئول: {relationName(r.owner)}
                  </div>
                  <div className="mt-2 flex flex-wrap gap-2 text-xs text-muted-foreground">
                    <span>مهلت: {faDate(r.dueDate)}</span><span>دسته: {r.category || "—"}</span><span>وابستگی: {(r.dependencies?.length ?? 0).toLocaleString("fa-IR")}</span>
                    {r.task ? <button type="button" className="font-bold text-primary underline-offset-4 hover:underline" onClick={() => nav(`/tasks/${r.task!.id}`)}>کار: {r.task.title}</button> : <span>بدون کار متصل</span>}
                  </div>
                  {r.notes ? <p className="mt-2 text-sm text-muted-foreground">یادداشت: {r.notes}</p> : null}
                  {r.blockedReason ? <p className="mt-2 rounded-lg bg-destructive/10 p-2 text-sm text-[var(--destructive-foreground)]">دلیل مسدودی: {r.blockedReason}</p> : null}
                </div>
                {canManage ? (
                  <EntityRowActions
                    actions={[
                      ...(permissions.includes("task:view") ? [{
                        id: "task",
                        label: r.task ? "قطع اتصال کار" : "اتصال کار موجود",
                        icon: Link2,
                        onClick: () => r.task ? m.unlinkTask.mutateAsync(r.id) : (setTaskDialog({ requirement: r, mode: "link" }), setTaskId(""), setTaskSearch("")),
                      }] : []),
                      ...(permissions.includes("task:create") && !r.task ? [{
                        id: "create-task",
                        label: "ایجاد کار",
                        icon: ListChecks,
                        onClick: () => { setTaskDialog({ requirement: r, mode: "create" }); setTaskTitle(`پیگیری الزام: ${r.title}`) },
                      }] : []),
                      {
                        id: "edit",
                        label: "ویرایش الزام",
                        icon: Plus,
                        onClick: () => open(r),
                      },
                      {
                        id: "delete",
                        label: "حذف الزام",
                        icon: Trash2,
                        tone: "danger",
                        confirmation: {
                          title: "حذف الزام",
                          description: "این الزام حذف شود؟",
                        },
                        onClick: () => m.remove.mutateAsync(r.id),
                      },
                    ]}
                  />
                ) : null}
              </article>
            ))}
          </div>
        ) : (
          <EmptyState
            title="الزامی ثبت نشده"
            description="نبود الزام یک وضعیت معتبر است؛ در صورت نیاز اولین الزام را اضافه کنید."
          />
        )}
      </QueryContent>
      <ResponsiveModal
        open={editing !== undefined}
        onClose={() => setEditing(undefined)}
        title={editing ? "ویرایش الزام" : "الزام جدید"}
      >
        <form
          className="grid gap-3"
          onSubmit={async (e) => {
            e.preventDefault()
            try {
              await m.save.mutateAsync({
                payload: {
                  ...form,
                  ownerId: form.ownerId || (editing ? null : undefined),
                  parentRequirementId: form.parentRequirementId || (editing ? null : undefined),
                  dueDate: form.dueDate || undefined,
                  referenceId: form.referenceId || undefined,
                  section: form.section || undefined,
                  page: form.page || undefined,
                },
                requirementId: editing?.id,
              })
              setEditing(undefined)
            } catch {
              // The mutation exposes the normalized API error inside the form.
            }
          }}
        >
          <FormField label="عنوان" required>
            {(props) => <Input
              {...props}
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />}
          </FormField>
          <FormField label="دسته‌بندی">
            {(props) => <Input
              {...props}
              value={form.category || ""}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
            />}
          </FormField>
          <FormField label="توضیحات">{(props) => <Textarea {...props} value={form.description || ""} onChange={(e) => setForm({ ...form, description: e.target.value })} />}</FormField>
          <div className="grid gap-3 sm:grid-cols-3">
            <FormField label="شناسه مرجع">{(props) => <Input {...props} value={form.referenceId || ""} onChange={(e) => setForm({ ...form, referenceId: e.target.value })} />}</FormField>
            <FormField label="بخش">{(props) => <Input {...props} value={form.section || ""} onChange={(e) => setForm({ ...form, section: e.target.value })} />}</FormField>
            <FormField label="صفحه">{(props) => <Input {...props} value={form.page || ""} onChange={(e) => setForm({ ...form, page: e.target.value })} />}</FormField>
          </div>
          <label>الزام والد<SearchableOptionSelect value={form.parentRequirementId || ""} onChange={(value) => setForm({ ...form, parentRequirementId: value || "" })} options={(q.data ?? []).filter((r) => r.id !== editing?.id && r.title.includes(parentSearch.trim())).map((r) => ({ id: r.id, label: r.referenceId ? `${r.referenceId} — ${r.title}` : r.title }))} search={parentSearch} onSearchChange={setParentSearch} placeholder="بدون والد" ariaLabel="الزام والد" /></label>
          <fieldset className="grid max-h-40 gap-2 overflow-y-auto rounded-xl border p-3">
            <legend className="px-1 text-sm font-bold">وابستگی به الزامات دیگر</legend>
            {(q.data ?? []).filter((r) => r.id !== editing?.id).length ? (
              (q.data ?? []).filter((r) => r.id !== editing?.id).map((r) => <label key={r.id} className="flex min-h-11 items-center gap-2 text-sm"><Checkbox checked={form.dependencyIds?.includes(r.id) ?? false} onChange={(e) => setForm({ ...form, dependencyIds: e.target.checked ? [...(form.dependencyIds ?? []), r.id] : (form.dependencyIds ?? []).filter((id) => id !== r.id) })} /><span>{r.referenceId ? `${r.referenceId} — ` : ""}{r.title}</span></label>)
            ) : (
              <p className="text-xs leading-6 text-muted-foreground">پس از ثبت یک الزام دیگر در همین مناقصه، می‌توانید وابستگی را هنگام ایجاد یا ویرایش الزام انتخاب کنید.</p>
            )}
          </fieldset>
          <label>
            وضعیت
            <SearchableOptionSelect
              value={form.status}
              onChange={(value) =>
                setForm({ ...form, status: (value || "OPEN") as never })
              }
              options={Object.entries(requirementPresentation.label)
                .filter(([, label]) => label.includes(statusSearch.trim()))
                .map(([id, label]) => ({ id, label }))}
              search={statusSearch}
              onSearchChange={setStatusSearch}
              allowEmpty={false}
              ariaLabel="وضعیت الزام"
            />
          </label>
          <label className="flex min-h-11 items-center gap-2">
            <Checkbox
              checked={form.mandatory}
              onChange={(e) =>
                setForm({ ...form, mandatory: e.target.checked })
              }
            />
            الزامی است
          </label>
          <label>
            مسئول
            <ScopedUserSelect value={form.ownerId} onChange={(value) => setForm({ ...form, ownerId: value || "" })} ariaLabel="مسئول الزام" />
          </label>
          <label>
            مهلت
            <PersianDatePicker
              value={
                form.dueDate
                  ? new Date(`${form.dueDate.slice(0, 10)}T12:00:00`)
                  : undefined
              }
              onChange={(date) =>
                setForm({
                  ...form,
                  dueDate: date
                    ? `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`
                    : "",
                })
              }
            />
          </label>
          <FormField label="پاسخ / نحوه تأمین الزام" description="متنی که برای پاسخ به الزام یا توضیح نحوه برآورده‌سازی آن استفاده می‌شود.">
            {(props) => <Textarea
              {...props}
              className="min-h-28"
              placeholder="پاسخ پیشنهادی یا نحوه برآورده‌سازی این الزام"
              value={form.response || ""}
              onChange={(e) => setForm({ ...form, response: e.target.value })}
            />}
          </FormField>
          <FormField label="یادداشت داخلی" description="برای هماهنگی داخلی تیم است و بخشی از پاسخ رسمی مناقصه محسوب نمی‌شود.">{(props) => <Textarea {...props} className="min-h-20" placeholder="نکات داخلی تیم درباره این الزام" value={form.notes || ""} onChange={(e) => setForm({ ...form, notes: e.target.value })} />}</FormField>
          {form.status === "BLOCKED" ? <FormField label="دلیل مسدودی" required>{(props) => <Textarea {...props} value={form.blockedReason || ""} onChange={(e) => setForm({ ...form, blockedReason: e.target.value })} />}</FormField> : null}
          {m.save.error ? <p role="alert" className="text-sm text-[var(--destructive-foreground)]">{getApiErrorMessage(m.save.error, "ثبت الزام انجام نشد. دوباره تلاش کنید.")}</p> : null}
          <FormActions onCancel={() => setEditing(undefined)} pending={m.save.isPending} disabled={!form.title.trim()} submitLabel="ذخیره الزام" />
        </form>
      </ResponsiveModal>
      <ResponsiveModal open={Boolean(taskDialog)} onClose={() => setTaskDialog(undefined)} title={taskDialog?.mode === "create" ? "ایجاد کار از الزام" : "اتصال کار موجود"}>
        {taskDialog?.mode === "link" ? <form className="grid gap-3" onSubmit={async (e) => { e.preventDefault(); if (!taskDialog || !taskId) return; await m.linkTask.mutateAsync({ requirementId: taskDialog.requirement.id, taskId }); setTaskDialog(undefined) }}>
          <label>کار<SearchableOptionSelect value={taskId} onChange={(value) => setTaskId(value || "")} options={tasks.data ?? []} search={taskSearch} onSearchChange={setTaskSearch} loading={tasks.isLoading || tasks.isFetching} placeholder="جستجو و انتخاب کار" ariaLabel="کار موجود" /></label>
          <FormActions onCancel={() => setTaskDialog(undefined)} pending={m.linkTask.isPending} disabled={!taskId} submitLabel="اتصال کار" />
        </form> : taskDialog ? <form className="grid gap-3" onSubmit={async (e) => { e.preventDefault(); await m.createTask.mutateAsync({ requirementId: taskDialog.requirement.id, payload: { title: taskTitle } }); setTaskDialog(undefined) }}>
          <label>عنوان کار<Input required value={taskTitle} onChange={(e) => setTaskTitle(e.target.value)} /></label>
          <p className="text-sm text-muted-foreground">شرح الزام و مرجع مناقصه به‌صورت خودکار به توضیحات کار افزوده می‌شود.</p>
          <FormActions onCancel={() => setTaskDialog(undefined)} pending={m.createTask.isPending} disabled={!taskTitle.trim()} submitLabel="ایجاد و اتصال کار" />
        </form> : null}
      </ResponsiveModal>
    </FormSection>
  )
}
function Deliverables({
  tender,
  canManage,
}: {
  tender: Tender
  canManage: boolean
}) {
  const m = useRequirementMutations(tender.id),
    [documentId, setDocumentId] = useState(""),
    [label, setLabel] = useState(""),
    [required, setRequired] = useState(true),
    [open, setOpen] = useState(false),
    [documentSearch, setDocumentSearch] = useState("")
  const debouncedDocumentSearch = useDebouncedValue(documentSearch, 250)
  const documents = useQuery({
    queryKey: ["technical-deliverable-documents", debouncedDocumentSearch],
    queryFn: () => technicalLookups("documents", debouncedDocumentSearch),
    enabled: open,
  })
  const availableDocuments = (documents.data ?? []).filter(
    (document) =>
      !tender.deliverables?.some(
        (deliverable) => deliverable.documentId === document.id
      )
  )
  return (
    <FormSection
      title="اقلام تحویلی"
      actions={
        canManage ? (
          <Button
            size="sm"
            onClick={() => {
              m.deliver.reset()
              setOpen(true)
            }}
          >
            <Plus className="size-4" />
            اتصال سند
          </Button>
        ) : null
      }
    >
      {tender.deliverables?.length ? (
        <div className="grid gap-2">
          {tender.deliverables.map((d) => (
            <div
              key={d.id}
              className="flex items-center justify-between rounded-xl border p-3"
            >
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <b>{d.label || relationName(d.document)}</b>
                  <span className="rounded-full border px-2 py-0.5 text-xs font-bold">{d.required ? "الزامی" : "اختیاری"}</span>
                  {(() => { const complete = ["APPROVED", "ACTIVE"].includes(d.document?.status || "") && Boolean(d.document?.versions?.some((version) => version.attachmentId)); return <span className={`rounded-full border px-2 py-0.5 text-xs font-bold ${complete ? "text-[var(--success)]" : "text-[var(--warning-foreground)]"}`}>{complete ? "کامل" : "ناقص"}</span> })()}
                </div>
                <div className="text-xs text-muted-foreground">
                  سند فنی: {relationName(d.document)}
                </div>
              </div>
              {canManage ? (
                <EntityRowActions
                  actions={[
                    {
                      id: "remove",
                      label: "حذف اتصال",
                      icon: Trash2,
                      tone: "danger",
                      confirmation: {
                        title: "حذف قلم تحویلی",
                        description: "اتصال این سند حذف شود؟",
                      },
                      onClick: () => m.removeDeliverable.mutateAsync(d.id),
                    },
                  ]}
                />
              ) : null}
            </div>
          ))}
        </div>
      ) : (
        <EmptyState
          title="قلم تحویلی ثبت نشده"
          description="سندهای فنی موجود را به مناقصه متصل کنید؛ محتوا کپی نمی‌شود."
        />
      )}
      <ResponsiveModal
        open={open}
        onClose={() => {
          if (!m.deliver.isPending) {
            m.deliver.reset()
            setOpen(false)
            setDocumentId("")
            setLabel("")
            setRequired(true)
            setDocumentSearch("")
          }
        }}
        title="اتصال سند فنی"
        description="یک سند موجود را به‌عنوان قلم تحویلی این مناقصه انتخاب کنید."
      >
        <form
          className="grid gap-3"
          onSubmit={async (e) => {
            e.preventDefault()
            if (!documentId) return
            try {
              await m.deliver.mutateAsync({
                documentId,
                label: label.trim() || undefined,
                required,
              })
              toast.success("سند فنی به مناقصه متصل شد.")
              m.deliver.reset()
              setOpen(false)
              setDocumentId("")
              setLabel("")
              setRequired(true)
              setDocumentSearch("")
            } catch {
              // The normalized mutation error is rendered below the form.
            }
          }}
        >
          <label>
            سند
            <SearchableOptionSelect
              value={documentId}
              onChange={(value) => setDocumentId(value || "")}
              options={availableDocuments}
              search={documentSearch}
              onSearchChange={setDocumentSearch}
              loading={documents.isLoading || documents.isFetching}
              emptyText={
                documents.isError
                  ? "دریافت اسناد انجام نشد."
                  : availableDocuments.length === 0 && !documents.isLoading
                    ? "سند قابل اتصالی پیدا نشد."
                    : undefined
              }
              allowEmpty={false}
              ariaLabel="سند فنی"
            />
          </label>
          <FormField label="عنوان تحویل" optional>{(props) => <Input {...props} value={label} onChange={(e) => setLabel(e.target.value)} />}</FormField>
          <label className="flex min-h-11 items-center gap-2"><Checkbox checked={required} onChange={(e) => setRequired(e.target.checked)} />قلم تحویلی الزامی است</label>
          {m.deliver.error ? (
            <p role="alert" className="rounded-xl bg-destructive/10 p-3 text-sm text-[var(--destructive-foreground)]">
              {getApiErrorMessage(m.deliver.error, "اتصال سند فنی انجام نشد.")}
            </p>
          ) : null}
          <FormActions onCancel={() => setOpen(false)} pending={m.deliver.isPending} disabled={!documentId} submitLabel="اتصال" />
        </form>
      </ResponsiveModal>
    </FormSection>
  )
}
function Readable({ value }: { value?: string | null }) {
  return value ? (
    <div className="mt-3 min-w-0 break-words text-sm leading-8 whitespace-pre-wrap">
      {value}
    </div>
  ) : (
    <p className="text-sm text-muted-foreground">محتوایی ثبت نشده است.</p>
  )
}
