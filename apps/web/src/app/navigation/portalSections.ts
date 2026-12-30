import type { LucideIcon } from "lucide-react"
import {
  BriefcaseBusiness,
  CalendarDays,
  Clock3,
  FolderOpen,
  Settings2,
  Users,
} from "lucide-react"

import { uiText } from "@/config/uiText"

export interface PortalSectionDefinition {
  id: string
  label: string
  icon: LucideIcon
  routeIds: readonly string[]
}

export const portalSectionDefinitions: readonly PortalSectionDefinition[] = [
  {
    id: "sales",
    label: uiText.navigation.groups.sales,
    icon: BriefcaseBusiness,
    routeIds: [
      "companies",
      "opportunities",
      "people",
      "activities",
      "customer-requests",
      "reports",
    ],
  },
  {
    id: "planning",
    label: uiText.navigation.groups.planning,
    icon: CalendarDays,
    routeIds: ["tasks", "meetings", "follow-ups"],
  },
  {
    id: "technical",
    label: uiText.navigation.groups.technical,
    icon: FolderOpen,
    routeIds: [
      "execution",
      "technical-library",
      "technical-collaboration",
    ],
  },
  {
    id: "workforce",
    label: uiText.navigation.groups.workforce,
    icon: Clock3,
    routeIds: [
      "admin-work-schedules",
      "admin-timesheets",
      "admin-timesheet-reports",
    ],
  },
  {
    id: "organization",
    label: uiText.navigation.groups.organization,
    icon: Users,
    routeIds: [
      "admin-users",
      "admin-teams",
      "admin-permissions",
      "admin-audit-logs",
    ],
  },
  {
    id: "configuration",
    label: uiText.navigation.groups.configuration,
    icon: Settings2,
    routeIds: [
      "admin-libraries",
      "admin-pipeline",
      "admin-execution-pipelines",
      "admin-exchange-rates",
      "admin-notifications",
    ],
  },
]

export const portalHomeRouteId = "dashboard"
export const portalWorkspaceRouteIds = ["collaboration"] as const
export const portalUtilityRouteId = "notifications"
export const portalAccountRouteIds = [
  "account-security",
  "account-usage",
  "account-timesheets",
  "account-leave",
] as const

const routeToGroupLabel = new Map<string, string>()

for (const section of portalSectionDefinitions) {
  for (const routeId of section.routeIds) {
    routeToGroupLabel.set(routeId, section.label)
  }
}

routeToGroupLabel.set(portalHomeRouteId, uiText.navigation.groups.home)
for (const routeId of portalWorkspaceRouteIds) {
  routeToGroupLabel.set(routeId, uiText.navigation.groups.workspace)
}
routeToGroupLabel.set(portalUtilityRouteId, uiText.navigation.groups.utilities)
for (const routeId of portalAccountRouteIds) {
  routeToGroupLabel.set(routeId, uiText.navigation.groups.account)
}
routeToGroupLabel.set("attention", uiText.navigation.groups.utilities)
routeToGroupLabel.set("account-profile", uiText.navigation.groups.account)

export function getPortalGroupLabelForRouteId(routeId: string) {
  return (
    routeToGroupLabel.get(routeId) ?? uiText.navigation.groups.other
  )
}
