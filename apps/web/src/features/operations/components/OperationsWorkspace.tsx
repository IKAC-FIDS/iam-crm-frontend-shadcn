import { useMemo, useRef, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { ListChecks, ShieldCheck } from "lucide-react"
import { toast } from "sonner"
import { SearchableOptionSelect } from "@/components/shared/SearchableOptionSelect"
import { QueryContent } from "@/components/shared/QueryContent"
import { SurfaceCard } from "@/components/shared/SurfaceCard"
import { TaskFormDialog } from "@/features/tasks/components/TaskFormDialog"
import { OpportunityFormDialog } from "@/features/opportunities/components/OpportunityFormDialog"
import {
  useCreateOpportunity,
  usePipelineStages,
} from "@/features/opportunities/hooks/useOpportunities"
import { ActivityFormDialog } from "@/features/activities/components/ActivityFormDialog"
import { MeetingFormDialog } from "@/features/meetings/components/MeetingFormDialog"
import { getApiErrorMessage } from "@/lib/apiResponse"
import { useAuthStore } from "@/store/authStore"
import type { OpportunityPayload } from "@/features/opportunities/types/opportunity.types"
import { CompanyConversationDialog } from "./CompanyConversationDialog"
import { OperationsAttentionCards } from "./OperationsAttentionCards"
import { OperationsCompanyList } from "./OperationsCompanyList"
import { OperationsFilters, type OperationsFilterState } from "./OperationsFilters"
import {
  OperationsQuickActions,
  type OperationsDialogKind,
} from "./OperationsQuickActions"
import { ProductPriceDrawer } from "./ProductPriceDrawer"
import { CompanyOpportunitiesDialog } from "./CompanyOpportunitiesDialog"
import { OperationsTodaySection } from "./OperationsTodaySection"
import { OperationsActivityDetailDialog } from "./OperationsActivityDetailDialog"
import { useOperationsCompanies } from "../hooks/useOperationsCompanies"
import {
  operationsKeys,
  useOperationsWorkspace,
} from "../hooks/useOperationsWorkspace"
import type { OperationsCompanyRow } from "../types/operations.types"
import { PersonalTodoPanel } from "@/features/personalTodos/components/PersonalTodoPanel"
import { useAdminUsers } from "@/features/admin/users/hooks/useAdminUsers"
import { getUser } from "@/features/admin/users/api/adminUsersApi"
import { CompanyEngagementDialog } from "@/features/companies/components/CompanyEngagementDialog"
import {
  updateCompanyEngagement,
  updateCompanyPin,
} from "../api/operations.api"

const DEFAULT_FILTERS: OperationsFilterState = {
  search: "",
  ownershipScope: "mine",
}

const DEFAULT_PAGE_SIZE = 20

export function OperationsWorkspace() {
  const todayRef = useRef<HTMLElement>(null)
  const [todayFocus, setTodayFocus] = useState<
    "tasks" | "meetings" | "conversations"
  >()
  const permissions = useAuthStore((state) => state.user?.permissions ?? [])
  const currentUser = useAuthStore((state) => state.user)
  const queryClient = useQueryClient()
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE)
  const [filters, setFilters] =
    useState<OperationsFilterState>(DEFAULT_FILTERS)
  const [dialog, setDialog] = useState<OperationsDialogKind | null>(null)
  const [selected, setSelected] = useState<OperationsCompanyRow | null>(null)
  const [targetUserId, setTargetUserId] = useState<string | undefined>()
  const [userSearch, setUserSearch] = useState("")
  const canInspectUsers = currentUser?.role === "ADMIN"
  const isOwnView = !targetUserId
  const effectivePermissions = isOwnView
    ? permissions
    : permissions.filter(
        (permission) =>
          !permission.endsWith(":create") && permission !== "company:update"
      )
  const canViewCompanies = permissions.includes("company:view")
  const users = useAdminUsers(
    { page: 1, limit: 50, search: userSearch || undefined, isActive: true },
    Boolean(canInspectUsers)
  )
  const selectedUserQuery = useQuery({
    queryKey: ["operations", "subject-user", targetUserId],
    queryFn: () => getUser(targetUserId as string),
    enabled: Boolean(targetUserId),
  })
  const selectedUser = targetUserId ? selectedUserQuery.data : currentUser
  const workspace = useOperationsWorkspace(targetUserId)
  const stages = usePipelineStages(dialog === "opportunity")
  const createOpportunity = useCreateOpportunity()
  const engagementMutation = useMutation({
    mutationFn: ({
      companyId,
      value,
    }: {
      companyId: string
      value: Parameters<typeof updateCompanyEngagement>[1]
    }) => updateCompanyEngagement(companyId, value),
  })
  const pinMutation = useMutation({
    mutationFn: ({
      companyId,
      isPinned,
    }: {
      companyId: string
      isPinned: boolean
    }) => updateCompanyPin(companyId, isPinned),
  })
  const companies = useOperationsCompanies(
    {
      userId: targetUserId,
      page,
      limit: pageSize,
      search: filters.search.trim() || undefined,
      priority: filters.priority,
      engagementStatus: filters.engagementStatus,
      pinnedOnly: filters.pinnedOnly,
      includeInactivePortfolio: filters.includeInactivePortfolio,
      attentionState: filters.attentionState,
      hasUnreadMessages: filters.hasUnreadMessages,
      hasActiveOpportunity: filters.hasActiveOpportunity,
      hasNoNextAction: filters.hasNoNextAction,
      ownershipScope: filters.ownershipScope,
    },
    canViewCompanies
  )
  const filtered = useMemo(
    () =>
      Boolean(
        filters.search ||
          filters.priority ||
          filters.engagementStatus ||
          filters.pinnedOnly ||
          filters.includeInactivePortfolio ||
          filters.attentionState ||
          filters.hasUnreadMessages ||
          filters.hasActiveOpportunity ||
          filters.hasNoNextAction ||
          filters.ownershipScope !== "mine"
      ),
    [filters]
  )

  const invalidateOperations = () =>
    queryClient.invalidateQueries({ queryKey: operationsKeys.all })
  const openDialog = (
    kind: OperationsDialogKind,
    row?: OperationsCompanyRow
  ) => {
    setSelected(row ?? null)
    setDialog(kind)
  }
  const closeDialog = () => {
    setDialog(null)
    setSelected(null)
  }
  const patchFilters = (values: Partial<OperationsFilterState>) => {
    setFilters((current) => ({ ...current, ...values }))
    setPage(1)
  }
  const clearFilters = () => {
    setFilters(DEFAULT_FILTERS)
    setPage(1)
  }

  function selectAttention(id: string) {
    if (id === "today")
      patchFilters({
        attentionState: "TODAY",
        hasUnreadMessages: false,
        hasActiveOpportunity: false,
      })
    else if (id === "overdue")
      patchFilters({
        attentionState: "OVERDUE",
        hasUnreadMessages: false,
        hasActiveOpportunity: false,
      })
    else if (id === "unread") {
      setTodayFocus("conversations")
      patchFilters({
        attentionState: undefined,
        hasUnreadMessages: true,
        hasActiveOpportunity: false,
      })
      todayRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
    } else if (id === "active")
      patchFilters({
        attentionState: undefined,
        hasUnreadMessages: false,
        hasActiveOpportunity: true,
      })
    else if (id === "meetings") {
      setTodayFocus("meetings")
      todayRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
    }
  }

  return (
    <section
      aria-labelledby="operations-workspace-title"
      className="grid min-w-0 gap-4"
    >
      <SurfaceCard className="dashboard-reveal p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2
              id="operations-workspace-title"
              className="flex items-center gap-2 text-base font-bold text-[var(--app-heading)]"
            >
              <span className="grid size-8 shrink-0 place-items-center rounded-[10px] bg-[var(--app-primary-soft)] text-[var(--app-primary)]">
                <ListChecks className="size-4" aria-hidden="true" />
              </span>
              {isOwnView
                ? "میز کار عملیات روزانه"
                : `عملیات ${selectedUser?.fullName || "کاربر"}`}
            </h2>
            <p className="mt-1 text-xs leading-6 text-[var(--app-text-secondary)]">
              {isOwnView
                ? "کارها، جلسه‌ها، گفتگوها، کارهای شخصی و سبد عملیاتی شرکت‌ها در یک نما"
                : "نمای مدیریتی و فقط‌خواندنی عملیات روزانه کاربر انتخاب‌شده"}
            </p>
          </div>
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            {canInspectUsers ? (
              <div className="w-full min-w-56 sm:w-64">
                <SearchableOptionSelect
                  value={targetUserId ?? currentUser?.id}
                  search={userSearch}
                  onSearchChange={setUserSearch}
                  options={[
                    ...(currentUser
                      ? [
                          {
                            id: currentUser.id,
                            label: `${currentUser.fullName} (خودم)`,
                            secondary: currentUser.email,
                          },
                        ]
                      : []),
                    ...(targetUserId && selectedUser
                      ? [
                          {
                            id: selectedUser.id,
                            label: selectedUser.fullName,
                            secondary: selectedUser.email,
                          },
                        ]
                      : []),
                    ...(users.data?.data ?? [])
                      .filter(
                        (item) =>
                          item.id !== currentUser?.id && item.id !== targetUserId
                      )
                      .map((item) => ({
                        id: item.id,
                        label: item.fullName,
                        secondary: item.email,
                      })),
                  ]}
                  loading={users.isLoading || users.isFetching}
                  allowEmpty={false}
                  placeholder="مشاهده عملیات کاربر"
                  ariaLabel="انتخاب کاربر برای مشاهده عملیات"
                  onChange={(userId) => {
                    setTargetUserId(
                      !userId || userId === currentUser?.id ? undefined : userId
                    )
                    setPage(1)
                  }}
                />
              </div>
            ) : null}
            {isOwnView ? (
              <OperationsQuickActions
                permissions={permissions}
                onAction={(kind) => openDialog(kind)}
              />
            ) : (
              <span className="inline-flex items-center gap-2 text-xs text-[var(--app-text-secondary)]">
                <ShieldCheck className="size-4" aria-hidden="true" />
                نمای مدیریتی فقط‌خواندنی
              </span>
            )}
          </div>
        </div>
      </SurfaceCard>

      <QueryContent
        query={workspace}
        errorTitle="دریافت خلاصه عملیات ناموفق بود"
      >
        {workspace.data ? (
          <OperationsAttentionCards
            attention={workspace.data.attention}
            capabilities={workspace.data.capabilities}
            active={
              todayFocus === "meetings"
                ? "meetings"
                : todayFocus === "conversations"
                  ? "unread"
                  : undefined
            }
            onSelect={selectAttention}
          />
        ) : null}
      </QueryContent>

      {workspace.data ? (
        <OperationsTodaySection
          ref={todayRef}
          workspace={workspace.data}
          focus={todayFocus}
          userId={targetUserId}
        />
      ) : null}

      <PersonalTodoPanel
        data={workspace.data?.personalTodos}
        readOnly={!isOwnView}
        subjectName={!isOwnView ? selectedUser?.fullName : undefined}
        userId={targetUserId}
      />

      {canViewCompanies ? (
        <>
          <OperationsFilters
            filters={filters}
            onPatch={patchFilters}
            onClear={clearFilters}
          />
          <section
            aria-labelledby="operations-companies-title"
            className="grid gap-3"
          >
            <div>
              <h2 id="operations-companies-title" className="ui-section-title">
                سبد عملیاتی شرکت‌ها
              </h2>
              <p className="mt-1 text-xs text-[var(--app-text-secondary)]">
                شرکت‌های پین‌شده، فعال، نیازمند اقدام یا موعدرسیده؛ سایر
                شرکت‌ها از طریق فیلتر «کل سبد» در دسترس‌اند.
              </p>
            </div>
            <QueryContent
              query={companies}
              errorTitle="دریافت شرکت‌های عملیاتی ناموفق بود"
            >
              <OperationsCompanyList
                page={page}
                pageSize={pageSize}
                result={companies.data}
                permissions={effectivePermissions}
                fetching={companies.isFetching}
                filtered={filtered}
                allowPersonalization={isOwnView}
                onPageChange={setPage}
                onPageSizeChange={(size) => {
                  setPageSize(size)
                  setPage(1)
                }}
                onAction={(action, row) => {
                  if (action === "pin") {
                    void pinMutation
                      .mutateAsync({
                        companyId: row.company.id,
                        isPinned: !row.company.isPinned,
                      })
                      .then(async () => {
                        await invalidateOperations()
                        toast.success(
                          row.company.isPinned
                            ? "شرکت از مهم‌ها برداشته شد."
                            : "شرکت به مهم‌ها اضافه شد."
                        )
                      })
                      .catch((error) =>
                        toast.error(
                          getApiErrorMessage(error, "تغییر پین انجام نشد.")
                        )
                      )
                    return
                  }
                  openDialog(action, row)
                }}
              />
            </QueryContent>
          </section>
        </>
      ) : null}

      <TaskFormDialog
        open={dialog === "task"}
        onOpenChange={(open) => {
          if (!open) closeDialog()
        }}
        initialCompanyId={selected?.company.id}
        lockCompany={Boolean(selected)}
        onSaved={() => {
          void invalidateOperations()
        }}
      />
      <ActivityFormDialog
        open={dialog === "activity"}
        onOpenChange={(open) => {
          if (!open) closeDialog()
        }}
        initialTargetType="COMPANY"
        initialCompanyId={selected?.company.id}
        lockTarget={Boolean(selected)}
        onSaved={invalidateOperations}
      />
      <MeetingFormDialog
        open={dialog === "meeting"}
        onOpenChange={(open) => {
          if (!open) closeDialog()
        }}
        initialCompanyId={selected?.company.id}
        lockCompany={Boolean(selected)}
        onSaved={() => {
          void invalidateOperations()
        }}
      />
      <OpportunityFormDialog
        open={dialog === "opportunity"}
        onOpenChange={(open) => {
          if (!open) closeDialog()
        }}
        initialCompanyId={selected?.company.id}
        lockCompany={Boolean(selected)}
        stages={stages.data ?? []}
        isPending={createOpportunity.isPending}
        onSubmit={async (payload) => {
          try {
            await createOpportunity.mutateAsync(payload as OpportunityPayload)
            closeDialog()
            await invalidateOperations()
            toast.success("فرصت با موفقیت ایجاد شد.")
          } catch (error) {
            toast.error(getApiErrorMessage(error, "ایجاد فرصت انجام نشد."))
            throw error
          }
        }}
      />
      <CompanyConversationDialog
        company={
          dialog === "conversation" && selected ? selected.company : null
        }
        onClose={() => {
          closeDialog()
          void invalidateOperations()
        }}
      />
      <CompanyOpportunitiesDialog
        row={dialog === "opportunities" ? selected : null}
        onClose={closeDialog}
      />
      <OperationsActivityDetailDialog
        activityId={selected?.lastActivity?.id}
        companyId={selected?.company.id}
        open={dialog === "activity-detail"}
        onClose={closeDialog}
      />
      <ProductPriceDrawer
        open={dialog === "products"}
        onOpenChange={(open) => {
          if (!open) closeDialog()
        }}
      />
      <CompanyEngagementDialog
        company={selected?.company ?? null}
        open={dialog === "engagement"}
        pending={engagementMutation.isPending}
        onClose={closeDialog}
        onSubmit={async (value) => {
          if (!selected) return
          try {
            await engagementMutation.mutateAsync({
              companyId: selected.company.id,
              value,
            })
            closeDialog()
            await invalidateOperations()
            toast.success("وضعیت سبد فروش شرکت ذخیره شد.")
          } catch (error) {
            toast.error(
              getApiErrorMessage(error, "ذخیره وضعیت شرکت انجام نشد.")
            )
          }
        }}
      />
    </section>
  )
}
