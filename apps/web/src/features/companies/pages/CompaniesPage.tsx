import { EntityListPage } from "@/components/shared/EntityListPage"
import { useState } from "react"
import { Building2, Fingerprint, Plus, UserRoundSearch } from "lucide-react"
import { useNavigate } from "react-router-dom"

import { DataTableToolbar } from "@/components/shared/DataTableToolbar"
import { AdvancedFilterPopover } from "@/components/shared/AdvancedFilterPopover"
import { EmptyState } from "@/components/shared/EmptyState"
import { QueryContent } from "@/components/shared/QueryContent"
import { enumParam, useListQueryState } from "@/lib/listQuery"
import { PageHero } from "@/components/shared/PageHero"
import { PaginationControls } from "@/components/shared/PaginationControls"
import { SearchableOptionSelect } from "@/components/shared/SearchableOptionSelect"
import { uiText } from "@/config/uiText"
import { useAuthStore } from "@/store/authStore"
import { Button } from "@workspace/ui/components/button"

import { ArchiveCompanyDialog } from "../components/ArchiveCompanyDialog"
import { ChangeCompanyOwnerDialog } from "../components/ChangeCompanyOwnerDialog"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { getApiErrorMessage } from "@/lib/apiResponse"
import { leadBankApi } from "@/features/admin/leadBank/leadBankApi"
import { CompanyEntityCard } from "../components/CompanyEntityCard"
import { CompanyEngagementDialog } from "../components/CompanyEngagementDialog"
import { CompanyFormDialog } from "../components/CompanyFormDialog"
import { CompanyRegistryLookupDialog } from "../components/CompanyRegistryLookupDialog"
import { PersonCompanyLookupDialog } from "../components/PersonCompanyLookupDialog"
import { companyQueryKeys, useCompanies } from "../hooks/useCompanies"
import {
  useCreateCompany,
  useSetCompanyEngagement,
  useSetCompanyPin,
  useUpdateCompany,
} from "../hooks/useCompanyMutations"
import type { Company, CompanyEngagementStatus } from "../types/company.types"
import { companyEngagementLabels } from "../utils/companyPresentation"

export function CompaniesPage() {
  const text = uiText.companies.list
  const navigate = useNavigate()
  const permissions = useAuthStore((state) => state.user?.permissions ?? [])
  const canCreate = permissions.includes("company:create")
  const canView = permissions.includes("company:view")
  const client = useQueryClient()
  const addLead = useMutation({
    mutationFn: leadBankApi.fromCompany,
    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: companyQueryKeys.lists() }),
        client.invalidateQueries({ queryKey: ["lead-bank"] }),
      ])
      toast.success("شرکت به لیست سرنخ‌ها منتقل شد")
    },
    onError: error => toast.error(getApiErrorMessage(error, "افزودن شرکت به سرنخ‌ها انجام نشد")),
  })
  const createMutation = useCreateCompany()

  const { params, page, pageSize, patch, setPage, setPageSize } =
    useListQueryState()
  const [createOpen, setCreateOpen] = useState(false)
  const [registryLookupOpen, setRegistryLookupOpen] = useState(false)
  const [personCompanyLookupOpen, setPersonCompanyLookupOpen] = useState(false)
  const [editCompany, setEditCompany] = useState<Company | null>(null)
  const [ownerCompany, setOwnerCompany] = useState<Company | null>(null)
  const [archiveCompany, setArchiveCompany] = useState<Company | null>(null)
  const [engagementCompany, setEngagementCompany] = useState<Company | null>(
    null
  )
  const engagementMutation = useSetCompanyEngagement()
  const pinMutation = useSetCompanyPin()
  const updateMutation = useUpdateCompany(editCompany?.id ?? "")
  const search = params.get("search") ?? ""
  const priority = enumParam(
    params.get("priority"),
    ["", "LOW", "MEDIUM", "HIGH", "STRATEGIC"],
    ""
  )
  const ownershipScope = enumParam(
    params.get("ownershipScope"),
    ["ALL", "MINE", "TEAM", "UNASSIGNED"],
    "ALL"
  )
  const archiveMode = enumParam(
    params.get("archiveMode"),
    ["ACTIVE", "ARCHIVED", "ALL"],
    "ACTIVE"
  )
  const engagementStatus = enumParam(
    params.get("engagementStatus"),
    [
      "",
      "ACTIVE",
      "NEEDS_ACTION",
      "NURTURE",
      "SNOOZED",
      "DORMANT",
      "DISQUALIFIED",
    ],
    ""
  ) as CompanyEngagementStatus | ""
  const pinnedOnly = params.get("pinnedOnly") === "true"

  const query = useCompanies({
    page,
    limit: pageSize,
    search: search.trim() || undefined,
    priority: priority || undefined,
    ownershipScope,
    includeArchived: archiveMode === "ALL",
    archivedOnly: archiveMode === "ARCHIVED",
    engagementStatus: engagementStatus || undefined,
    pinnedOnly,
  })

  const hasActiveFilters =
    Boolean(search.trim()) ||
    Boolean(priority) ||
    ownershipScope !== "ALL" ||
    archiveMode !== "ACTIVE" ||
    Boolean(engagementStatus) ||
    pinnedOnly

  function clearFilters() {
    patch({
      search: undefined,
      priority: undefined,
      ownershipScope: undefined,
      archiveMode: undefined,
      engagementStatus: undefined,
      pinnedOnly: undefined,
    })
  }

  return (
    <EntityListPage className="min-h-0 grid-rows-[auto_auto_auto] overflow-visible lg:h-full lg:grid-rows-[auto_auto_minmax(0,1fr)] lg:overflow-hidden">
      <PageHero
        accessBadge={{ label: "مدیریت حساب‌های مشتری", icon: Building2 }}
        title={text.title}
        description={text.description}
        primaryAction={
          canCreate
            ? {
                label: text.create,
                icon: Plus,
                onClick: () => setCreateOpen(true),
              }
            : undefined
        }
        secondaryActions={
          canView
            ? [
                {
                  id: "registry-lookup",
                  label: "استعلام جامع شرکت",
                  icon: Fingerprint,
                  variant: "outline",
                  onClick: () => setRegistryLookupOpen(true),
                },
                {
                  id: "person-company-lookup",
                  label: "استعلام شرکت‌های یک شخص",
                  icon: UserRoundSearch,
                  variant: "outline",
                  onClick: () => setPersonCompanyLookupOpen(true),
                },
              ]
            : []
        }
      />

      <DataTableToolbar
        filtersClassName="grid grid-cols-1 sm:grid-cols-2"
        searchValue={search}
        onSearchChange={(value) => {
          patch({ search: value }, { replace: true })
        }}
        searchPlaceholder={text.searchPlaceholder}
        hasActiveFilters={hasActiveFilters}
        onClearFilters={clearFilters}
        quickFilters={(
          [
            ["ALL", text.filters.allOwners],
            ["MINE", text.filters.mine],
            ["TEAM", text.filters.team],
            ["UNASSIGNED", text.filters.unassigned],
          ] as const
        )
          .map(([value, label]) => (
            <Button
              key={value}
              type="button"
              size="sm"
              variant={ownershipScope === value ? "default" : "outline"}
              aria-pressed={ownershipScope === value}
              className="shrink-0 rounded-xl"
              onClick={() => patch({ ownershipScope: value })}
            >
              {label}
            </Button>
          ))
          .concat(
            <Button
              key="pinned"
              type="button"
              size="sm"
              variant={pinnedOnly ? "default" : "outline"}
              aria-pressed={pinnedOnly}
              className="shrink-0 rounded-xl"
              onClick={() =>
                patch({ pinnedOnly: pinnedOnly ? undefined : "true" })
              }
            >
              مهم‌های من
            </Button>
          )}
        filters={
          <>
            <SearchableOptionSelect
              ariaLabel={text.filters.allPriorities}
              value={priority}
              options={[
                { id: "STRATEGIC", label: text.priorities.STRATEGIC },
                { id: "HIGH", label: text.priorities.HIGH },
                { id: "MEDIUM", label: text.priorities.MEDIUM },
                { id: "LOW", label: text.priorities.LOW },
              ]}
              search=""
              onSearchChange={() => undefined}
              onChange={(value) => patch({ priority: value })}
              placeholder={text.filters.allPriorities}
              searchable={false}
            />

            <SearchableOptionSelect
              ariaLabel="همه وضعیت‌های سبد فروش"
              value={engagementStatus}
              options={Object.entries(companyEngagementLabels).map(
                ([id, label]) => ({ id, label })
              )}
              search=""
              onSearchChange={() => undefined}
              onChange={(value) =>
                patch({ engagementStatus: value || undefined })
              }
              placeholder="همه وضعیت‌های سبد فروش"
              searchable={false}
            />

            <AdvancedFilterPopover
              activeCount={archiveMode === "ACTIVE" ? 0 : 1}
              label={text.filters.allArchiveStates}
              title="فیلتر وضعیت شرکت"
              description="شرکت‌های فعال، بایگانی‌شده یا همه شرکت‌ها را نمایش دهید."
              onClear={() => patch({ archiveMode: undefined })}
            >
              <SearchableOptionSelect
                ariaLabel={text.filters.allArchiveStates}
                value={archiveMode}
                options={[
                  { id: "ACTIVE", label: text.filters.activeOnly },
                  { id: "ARCHIVED", label: text.filters.archivedOnly },
                  { id: "ALL", label: text.filters.allArchiveStates },
                ]}
                search=""
                onSearchChange={() => undefined}
                onChange={(value) => patch({ archiveMode: value })}
                searchable={false}
                allowEmpty={false}
              />
            </AdvancedFilterPopover>
          </>
        }
      />

      <QueryContent query={query} errorTitle={text.errorTitle}>
        <div className="flex flex-col gap-3 lg:min-h-0 lg:overflow-hidden">
          {(query.data?.data ?? []).length ? (
            <div className="rounded-[var(--app-radius-card)] border border-[var(--app-divider)] bg-[var(--app-surface)]/55 p-2 shadow-[var(--app-shadow-card)] lg:min-h-0 lg:flex-1 lg:overflow-hidden">
              <div
                className="ui-contained-scroll overflow-visible py-1 ps-2 pe-1 outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-primary)] focus-visible:ring-inset lg:h-full lg:overflow-y-auto lg:overscroll-contain"
                aria-label={text.title}
                tabIndex={0}
              >
                <div className="grid gap-2.5">
                  {(query.data?.data ?? []).map((company) => (
                    <CompanyEntityCard
                      key={company.id}
                      company={company}
                      permissions={permissions}
                      onView={() => navigate(`/companies/${company.id}`)}
                      onAddLead={() => {
                        if (!company.industryId && !company.industryRef?.id) {
                          toast.error("ابتدا صنعت شرکت را مشخص و ذخیره کنید")
                          if (permissions.includes("company:update")) setEditCompany(company)
                          return
                        }
                        if (!addLead.isPending) addLead.mutate(company.id)
                      }}
                      onEdit={() => setEditCompany(company)}
                      onChangeOwner={() => setOwnerCompany(company)}
                      onToggleArchive={() => setArchiveCompany(company)}
                      onEditEngagement={() => setEngagementCompany(company)}
                      onTogglePin={() =>
                        pinMutation.mutate({
                          companyId: company.id,
                          isPinned: !company.isPinned,
                        })
                      }
                    />
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <EmptyState
              icon={Building2}
              title={text.emptyTitle}
              description={text.emptyDescription}
            />
          )}

          <div className="shrink-0">
            <PaginationControls
              page={query.data?.meta.page ?? page}
              pageCount={query.data?.meta.totalPages ?? 1}
              onPageChange={setPage}
              pageSize={pageSize}
              onPageSizeChange={setPageSize}
              total={query.data?.meta.total}
              disabled={query.isFetching}
            />
          </div>
        </div>
      </QueryContent>

      <CompanyFormDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        mode="create"
        isPending={createMutation.isPending}
        submitError={createMutation.error}
        onSubmit={async (payload) => {
          const company = await createMutation.mutateAsync(payload)
          setCreateOpen(false)
          navigate(`/companies/${company.id}`)
        }}
      />

      <CompanyRegistryLookupDialog
        open={registryLookupOpen}
        onOpenChange={setRegistryLookupOpen}
      />

      <PersonCompanyLookupDialog
        open={personCompanyLookupOpen}
        onOpenChange={setPersonCompanyLookupOpen}
      />

      {editCompany ? (
        <CompanyFormDialog
          open
          onOpenChange={(open) => {
            if (!open) setEditCompany(null)
          }}
          mode="edit"
          company={editCompany}
          isPending={updateMutation.isPending}
          submitError={updateMutation.error}
          onSubmit={async (payload) => {
            await updateMutation.mutateAsync(payload)
            setEditCompany(null)
          }}
        />
      ) : null}

      {ownerCompany ? (
        <ChangeCompanyOwnerDialog
          company={ownerCompany}
          open
          onOpenChange={(open) => {
            if (!open) setOwnerCompany(null)
          }}
        />
      ) : null}

      {archiveCompany ? (
        <ArchiveCompanyDialog
          company={archiveCompany}
          open
          onOpenChange={(open) => {
            if (!open) setArchiveCompany(null)
          }}
        />
      ) : null}

      <CompanyEngagementDialog
        company={engagementCompany}
        open={Boolean(engagementCompany)}
        pending={engagementMutation.isPending}
        onClose={() => setEngagementCompany(null)}
        onSubmit={async (payload) => {
          if (!engagementCompany) return
          await engagementMutation.mutateAsync({
            companyId: engagementCompany.id,
            payload,
          })
          setEngagementCompany(null)
        }}
      />
    </EntityListPage>
  )
}
