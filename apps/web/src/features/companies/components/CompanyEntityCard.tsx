import {
  Archive,
  Building2,
  CalendarDays,
  Eye,
  Pencil,
  Layers3,
  ListPlus,
  Pin,
  PinOff,
  RefreshCcw,
  UserRoundCog,
} from "lucide-react"

import {
  EntityCard,
  type EntityBadgeDescriptor,
} from "@/components/shared/EntityCard"
import type { EntityAction } from "@/components/shared/EntityRowActions"
import { IdentityAvatar } from "@/components/shared/IdentityAvatar"
import type { StatusTone } from "@/components/shared/StatusBadge"
import { uiText } from "@/config/uiText"

import type { Company, CompanyActivityStatus } from "../types/company.types"
import {
  activityStatusLabel,
  companyDisplayName,
  formatCompanyDate,
  priorityLabel,
} from "../utils/companyFormatters"
import {
  companyEngagementLabels,
  companyEngagementTones,
  companyPriorityTone,
} from "../utils/companyPresentation"

const activityStatusTone: Record<CompanyActivityStatus, StatusTone> = {
  ACTIVE: "success",
  INACTIVE: "warning",
  MERGED: "info",
  UNKNOWN: "neutral",
}

const activityStatusAccent: Record<CompanyActivityStatus, string> = {
  ACTIVE: "var(--success)",
  INACTIVE: "var(--warning)",
  MERGED: "var(--app-primary)",
  UNKNOWN: "var(--app-text-secondary)",
}

type CompanyEntityCardProps = {
  company: Company
  permissions: readonly string[]
  onView: () => void
  onAddLead?: () => void
  onEdit: () => void
  onChangeOwner: () => void
  onToggleArchive: () => void
  onEditEngagement: () => void
  onTogglePin: () => void
}

export function CompanyEntityCard({
  company,
  permissions,
  onView,
  onAddLead,
  onEdit,
  onChangeOwner,
  onToggleArchive,
  onEditEngagement,
  onTogglePin,
}: CompanyEntityCardProps) {
  const text = uiText.companies.list
  const name = companyDisplayName(company.legalName, company.brandName)
  const industry = company.industryRef?.name || company.industry
  const subtitle =
    company.brandName && company.brandName !== company.legalName
      ? company.legalName
      : industry || uiText.common.notAvailable
  const canEdit = permissions.includes("company:update")
  const canChangeOwner = permissions.includes("company:change-owner")
  const canToggleArchive = company.archivedAt
    ? permissions.includes("company:restore")
    : permissions.includes("company:archive")

  const badges: EntityBadgeDescriptor[] = [
    company.archivedAt
      ? { id: "archive-status", label: text.archived, tone: "warning" }
      : {
          id: "activity-status",
          label: company.activityStatus
            ? activityStatusLabel[company.activityStatus]
            : text.active,
          tone: company.activityStatus
            ? activityStatusTone[company.activityStatus]
            : "success",
        },
  ]

  badges.push({
    id: "engagement-status",
    label: companyEngagementLabels[company.engagementStatus],
    tone: companyEngagementTones[company.engagementStatus],
    tooltip: `وضعیت سبد فروش: ${companyEngagementLabels[company.engagementStatus]}`,
  })

  if (company.isPinned) {
    badges.push({ id: "pinned", label: "مهم برای من", tone: "primary" })
  }

  if (company.priority) {
    badges.push({
      id: "priority",
      label: priorityLabel[company.priority],
      tone: companyPriorityTone[company.priority],
      tooltip: `${text.columns.priority}: ${priorityLabel[company.priority]}`,
    })
  }

  const actions: EntityAction[] = [
    { id: "view", label: text.openCompany, icon: Eye, onClick: onView },
    {
      id: "pin",
      label: company.isPinned ? "برداشتن از مهم‌ها" : "افزودن به مهم‌ها",
      icon: company.isPinned ? PinOff : Pin,
      onClick: onTogglePin,
    },
    {
      id: "add-lead",
      label: !company.industryId && !company.industryRef?.id && canEdit
        ? "تعیین صنعت برای افزودن به سرنخ‌ها" : "افزودن به سرنخ‌ها",
      icon: ListPlus,
      visible: Boolean(onAddLead && !company.archivedAt && company.engagementStatus === "NEEDS_ACTION"
        && ["company:view", "library:lead-bank:view", "library:lead-bank:manage"].every(p => permissions.includes(p))),
      onClick: () => onAddLead?.(),
    },
    {
      id: "engagement",
      label: "تغییر وضعیت سبد فروش",
      icon: Layers3,
      onClick: onEditEngagement,
      visible: canEdit,
    },
    {
      id: "edit",
      label: uiText.companies.detail.edit,
      icon: Pencil,
      onClick: onEdit,
      visible: canEdit,
    },
    {
      id: "change-owner",
      label: "تغییر مالک",
      icon: UserRoundCog,
      onClick: onChangeOwner,
      visible: canChangeOwner,
    },
    {
      id: "archive",
      label: company.archivedAt ? "بازگردانی شرکت" : "بایگانی شرکت",
      icon: company.archivedAt ? RefreshCcw : Archive,
      onClick: onToggleArchive,
      visible: canToggleArchive,
      variant: company.archivedAt ? "default" : "danger",
    },
  ]

  return (
    <EntityCard
      id={company.id}
      title={name}
      subtitle={subtitle}
      ariaLabel={`${text.columns.company}: ${name}`}
      archived={Boolean(company.archivedAt)}
      accentColor={
        company.archivedAt
          ? "var(--warning)"
          : company.activityStatus
            ? activityStatusAccent[company.activityStatus]
            : "var(--success)"
      }
      onClick={onView}
      logo={
        <IdentityAvatar
          name={name}
          mediaPath={`/companies/${company.id}/logo`}
          hasMedia={Boolean(company.logoObjectKey)}
          mediaVersion={company.logoObjectKey}
          fallbackIcon={<Building2 className="size-5" />}
          className="size-14 rounded-2xl text-lg"
        />
      }
      badges={badges}
      owner={
        company.owner
          ? {
              name: company.owner.fullName,
              role: company.owner.team || "مالک شرکت",
              avatar: (
                <IdentityAvatar
                  name={company.owner.fullName}
                  mediaPath={`/users/${company.owner.id}/avatar`}
                  hasMedia={Boolean(company.owner.avatarObjectKey)}
                  mediaVersion={company.owner.avatarObjectKey}
                  className="size-10 rounded-full text-xs"
                />
              ),
            }
          : null
      }
      ownerFallback={text.unassigned}
      metadata={[
        {
          id: "updated-at",
          label: text.columns.updatedAt,
          value: formatCompanyDate(company.updatedAt),
          icon: CalendarDays,
        },
      ]}
      actions={actions}
    />
  )
}
