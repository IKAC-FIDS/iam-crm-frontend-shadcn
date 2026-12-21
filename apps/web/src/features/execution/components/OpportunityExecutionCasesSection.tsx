import { ClipboardList, ExternalLink, Plus } from "lucide-react"
import { useState } from "react"
import { useNavigate } from "react-router-dom"

import { ContentSection } from "@/components/shared/ContentSection"
import { EmptyState } from "@/components/shared/EmptyState"
import { ErrorState } from "@/components/shared/ErrorState"
import { LoadingState } from "@/components/shared/LoadingState"
import { Button } from "@workspace/ui/components/button"

import { useExecutionCases } from "../hooks"
import { ExecutionCaseCard } from "./ExecutionCaseCard"
import { CreateExecutionCaseDialog } from "./ExecutionCaseFormDialog"
import { ExecutionPermissionNotice } from "./ExecutionPrimitives"
import { canCreateExecutionCase } from "../utils"

export function OpportunityExecutionCasesSection({
  opportunity,
  permissions,
}: {
  opportunity: {
    id: string
    title: string
    archivedAt?: string | null
    stage?: {
      isTerminal?: boolean
      terminalType?: string | null
    } | null
  }
  permissions: string[]
}) {
  const navigate = useNavigate()
  const [createOpen, setCreateOpen] = useState(false)
  const canView = permissions.includes("execution-case:view")
  const canViewPipelines = permissions.includes("execution-pipeline:view")
  const canAssign = permissions.includes("execution-case:assign")
  const hasCreatePermission =
    canView &&
    canViewPipelines &&
    permissions.includes("execution-case:create") &&
    permissions.includes("opportunity:view")
  const canCreate = canCreateExecutionCase(permissions, opportunity)
  const casesQuery = useExecutionCases(
    { opportunityId: opportunity.id, page: 1, limit: 50 },
    canView
  )
  const cases = casesQuery.data?.data ?? []
  const eligibleForCreate =
    !opportunity.archivedAt &&
    opportunity.stage?.isTerminal === true &&
    opportunity.stage?.terminalType === "WON"

  return (
    <ContentSection
      title="پرونده‌های اجرایی"
      icon={ClipboardList}
      description="پرونده‌های نصب، راه‌اندازی و خدمات پس از فروش مرتبط با این فرصت"
      action={
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="rounded-xl"
            onClick={() => navigate("/execution")}
          >
            <ExternalLink className="size-4" />
            تابلوی اجرا
          </Button>
          {hasCreatePermission ? (
            <Button
              type="button"
              size="sm"
              className="rounded-xl"
              disabled={!canCreate}
              title={
                canCreate
                  ? undefined
                  : opportunity.archivedAt
                    ? "فرصت بایگانی‌شده اجازه ایجاد پرونده جدید ندارد."
                    : "ایجاد پرونده فقط برای فرصت‌های فروش موفق ممکن است."
              }
              onClick={() => setCreateOpen(true)}
            >
              <Plus className="size-4" />
              ایجاد پرونده اجرایی
            </Button>
          ) : null}
        </div>
      }
    >
      {!canView ? (
        <ExecutionPermissionNotice />
      ) : (
        <div className="grid gap-3">
          {hasCreatePermission && !canCreate ? (
            <ExecutionPermissionNotice>
              {opportunity.archivedAt
                ? "این فرصت بایگانی شده است و امکان ایجاد پرونده اجرایی جدید برای آن وجود ندارد؛ پرونده‌های قبلی قابل مشاهده هستند."
                : "ایجاد پرونده اجرایی فقط برای فرصت‌هایی فعال است که مرحله فروش آن‌ها «موفق / Won» باشد."}
            </ExecutionPermissionNotice>
          ) : null}
          {canView &&
          permissions.includes("execution-case:create") &&
          !canViewPipelines ? (
            <ExecutionPermissionNotice>
              برای ایجاد پرونده اجرایی، علاوه بر مجوز ایجاد پرونده، مجوز مشاهده
              پایپلاین‌های اجرایی نیز لازم است.
            </ExecutionPermissionNotice>
          ) : null}
          {casesQuery.isLoading ? (
            <LoadingState rows={2} />
          ) : casesQuery.isError ? (
            <ErrorState
              title="دریافت پرونده‌های اجرایی انجام نشد"
              description="دسترسی یا اتصال خود را بررسی کنید و دوباره تلاش کنید."
              retryLabel="تلاش دوباره"
              onRetry={() => void casesQuery.refetch()}
            />
          ) : cases.length ? (
            <>
              <div className="grid gap-3 md:grid-cols-2">
                {cases.map((item) => (
                  <ExecutionCaseCard
                    key={item.id}
                    item={item}
                    showPipeline
                    compact
                  />
                ))}
              </div>
              {(casesQuery.data?.meta.total ?? 0) > 50 ? (
                <p className="text-[0.6875rem] leading-5 text-[var(--app-text-secondary)]">
                  فقط ۵۰ پرونده اول نمایش داده شده است؛ برای مشاهده همه پرونده‌ها
                  به تابلوی اجرا بروید.
                </p>
              ) : null}
            </>
          ) : (
            <EmptyState
              icon={ClipboardList}
              title="پرونده اجرایی برای این فرصت ثبت نشده است"
              description={
                eligibleForCreate && canCreate
                  ? "برای شروع فرآیند نصب یا خدمات، یک پرونده اجرایی روی پایپلاین دلخواه ایجاد کنید."
                  : "پس از موفق‌شدن فرصت فروش، می‌توانید پرونده اجرایی برای آن ایجاد کنید."
              }
            />
          )}
        </div>
      )}

      {createOpen && canView && canViewPipelines ? (
        <CreateExecutionCaseDialog
          opportunity={{ id: opportunity.id, title: opportunity.title }}
          canAssign={canAssign}
          canViewPipelines={canViewPipelines}
          onClose={() => setCreateOpen(false)}
        />
      ) : null}
    </ContentSection>
  )
}
