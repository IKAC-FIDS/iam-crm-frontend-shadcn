import type { LucideIcon } from "lucide-react"
import {
  Activity,
  Bell,
  BookOpen,
  BriefcaseBusiness,
  Building2,
  CalendarDays,
  ChartNoAxesCombined,
  CircleDollarSign,
  Gauge,
  History,
  KeyRound,
  LayoutDashboard,
  ListChecks,
  Settings2,
  ShieldCheck,
  Users,
  UserRound,
  Rocket,
  FileText,
  FolderOpen,
  Mail,
  MessagesSquare,
  ClipboardList,
  ClipboardPenLine,
} from "lucide-react"

import { uiText } from "@/config/uiText"

const navText = uiText.navigation

export type RouteAccessPolicy =
  | { type: "authenticated" }
  | {
      type: "permissions"
      mode: "any" | "all"
      permissions: readonly string[]
    }

export type NavigationGroupKey = keyof typeof uiText.navigation.groups

export interface AppMenuRoute {
  id: string
  path: string
  label: string
  group: NavigationGroupKey | null
  order: number
  icon: LucideIcon
  access: RouteAccessPolicy
  showInNavigation?: boolean
}

const authenticated = { type: "authenticated" } as const

const technicalAny = (permissions: readonly string[]) =>
  ({ type: "permissions", mode: "any", permissions }) as const

export const technicalCenterAccess: RouteAccessPolicy = technicalAny([
  "technical-release:view",
  "technical-document:view",
  "technical-resource:view",
])

const any = (permissions: readonly string[]) =>
  ({ type: "permissions", mode: "any", permissions }) as const

export const technicalCenterRoutes: readonly AppMenuRoute[] = [
  {
    id: "technical-library",
    path: "/technical/library",
    label: uiText.technicalCenter.library.title,
    group: "operations",
    order: 150,
    icon: FolderOpen,
    access: technicalAny(["technical-resource:view"]),
  },
  {
    id: "technical-releases",
    path: "/technical/releases",
    label: uiText.technicalCenter.releases.title,
    group: "operations",
    order: 151,
    icon: Rocket,
    access: technicalAny(["technical-release:view"]),
    showInNavigation: false,
  },
  {
    id: "technical-documents",
    path: "/technical/documents",
    label: uiText.technicalCenter.documents.title,
    group: "operations",
    order: 180,
    icon: FileText,
    access: technicalAny(["technical-document:view"]),
    showInNavigation: false,
  },
  {
    id: "technical-resources",
    path: "/technical/resources",
    label: uiText.technicalCenter.resources.title,
    group: "operations",
    order: 190,
    icon: FolderOpen,
    access: technicalAny(["technical-resource:view"]),
    showInNavigation: false,
  },
]

export const appMenuRoutes: readonly AppMenuRoute[] = [
  {
    id: "customer-requests",
    path: "/customer-requests",
    label: "درخواست‌های مشتریان",
    group: "operations",
    order: 65,
    icon: ClipboardList,
    access: any(["customer-request:view"]),
  },
  {
    id: "admin-customer-request-types",
    path: "/admin/customer-request-types",
    label: "انواع درخواست مشتری",
    group: "management",
    order: 288,
    icon: ClipboardPenLine,
    access: any(["customer-request-type:view", "customer-request-type:manage"]),
    showInNavigation: false,
  },
  {
    id: "collaboration",
    path: "/collaboration",
    label: "مرکز همکاری",
    group: null,
    order: 7,
    icon: MessagesSquare,
    access: {
      type: "permissions",
      mode: "all",
      permissions: ["collaboration:view"],
    },
  },
  {
    id: "operations-workspace",
    path: "/operations",
    label: "عملیات من",
    group: null,
    order: 5,
    icon: ListChecks,
    access: {
      type: "permissions",
      mode: "all",
      permissions: [
        "company:view",
        "task:view",
        "opportunity:view",
        "activity:view",
        "meeting:view",
      ],
    },
  },
  {
    id: "admin-work-schedules",
    path: "/admin/work-schedules",
    label: "برنامه کاری سازمان",
    group: "management",
    order: 330,
    icon: CalendarDays,
    access: any(["organization:manage"]),
  },
  {
    id: "account-timesheets",
    path: "/account/timesheets",
    label: "کارکرد من",
    group: "account",
    order: 310,
    icon: ListChecks,
    access: any(["timesheet:view"]),
  },
  {
    id: "account-leave",
    path: "/account/leave-requests",
    label: "مرخصی‌های من",
    group: "account",
    order: 320,
    icon: CalendarDays,
    access: any(["leave:view"]),
  },
  {
    id: "admin-timesheets",
    path: "/admin/timesheets",
    label: "مدیریت کارکرد تیم",
    group: "management",
    order: 310,
    icon: Users,
    access: any([
      "timesheet:approve",
      "timesheet:approve-organization",
      "timesheet:view-organization",
      "leave:approve",
      "leave:approve-organization",
      "leave:view-organization",
    ]),
  },
  {
    id: "admin-timesheet-reports",
    path: "/admin/timesheets/reports",
    label: "گزارش عملکرد کارکنان",
    group: "management",
    order: 320,
    icon: ChartNoAxesCombined,
    access: any(["timesheet:report"]),
  },
  ...technicalCenterRoutes,
  {
    id: "dashboard",
    path: "/dashboard",
    label: navText.dashboard,
    group: null,
    order: 10,
    icon: LayoutDashboard,
    access: authenticated,
  },

  {
    id: "companies",
    path: "/companies",
    label: navText.companies,
    group: "operations",
    order: 20,
    icon: Building2,
    access: any(["company:view"]),
  },
  {
    id: "opportunities",
    path: "/opportunities",
    label: navText.opportunities,
    group: "operations",
    order: 30,
    icon: BriefcaseBusiness,
    access: any(["opportunity:view"]),
  },
  {
    id: "execution",
    path: "/execution",
    label: navText.execution,
    group: "operations",
    order: 70,
    icon: ClipboardList,
    access: any(["execution-case:view"]),
  },
  {
    id: "tasks",
    path: "/tasks",
    label: navText.tasks,
    group: "operations",
    order: 10,
    icon: ListChecks,
    access: any(["task:view"]),
  },
  {
    id: "meetings",
    path: "/meetings",
    label: navText.meetings,
    group: "operations",
    order: 20,
    icon: CalendarDays,
    access: any(["meeting:view"]),
  },
  {
    id: "attention",
    path: "/attention",
    label: "مرکز پیگیری‌ها و اعلان‌ها",
    group: null,
    order: 35,
    icon: Bell,
    access: any(["follow-up:view", "activity:view", "notification:view"]),
    showInNavigation: false,
  },
  {
    id: "follow-ups",
    path: "/follow-ups",
    label: navText.followUps,
    group: "operations",
    order: 40,
    icon: Bell,
    access: any(["follow-up:view", "activity:view"]),
  },
  {
    id: "notifications",
    path: "/notifications",
    label: navText.notifications,
    group: "operations",
    order: 50,
    icon: Bell,
    access: any(["notification:view"]),
  },
  {
    id: "people",
    path: "/people",
    label: navText.people,
    group: "operations",
    order: 90,
    icon: UserRound,
    access: any(["people:directory:view"]),
  },
  {
    id: "activities",
    path: "/activities",
    label: navText.activities,
    group: "operations",
    order: 30,
    icon: Activity,
    access: any(["activity:view"]),
  },
  {
    id: "reports",
    path: "/reports",
    label: navText.reports,
    group: "operations",
    order: 110,
    icon: ChartNoAxesCombined,
    access: any(["report:view"]),
  },

  {
    id: "admin-users",
    path: "/admin/users",
    label: navText.users,
    group: "management",
    order: 210,
    icon: Users,
    access: any(["user:view"]),
  },
  {
    id: "admin-teams",
    path: "/admin/teams",
    label: navText.teams,
    group: "management",
    order: 220,
    icon: Users,
    access: any(["team:view", "team:manage"]),
  },
  {
    id: "admin-exchange-rates",
    path: "/admin/exchange-rates",
    label: navText.exchangeRates,
    group: "management",
    order: 230,
    icon: CircleDollarSign,
    access: {
      type: "permissions",
      mode: "all",
      permissions: ["exchange-rate:view", "financial:view"],
    },
  },
  {
    id: "admin-permissions",
    path: "/admin/permissions",
    label: navText.rolesAndPermissions,
    group: "management",
    order: 260,
    icon: ShieldCheck,
    access: any([
      "permission:view",
      "permission:manage",
      "role:view",
      "role:manage",
    ]),
  },
  {
    id: "admin-libraries",
    path: "/admin/libraries",
    label: navText.libraries,
    group: "management",
    order: 270,
    icon: BookOpen,
    access: any([
      "library:industry:view",
      "library:lead-bank:view",
      "library:lead-bank:manage",
      "library:lead-bank:convert",
      "library:industry:manage",
      "library:pain-point:view",
      "library:pain-point:manage",
      "library:use-case:view",
      "library:use-case:manage",
      "library:persona:view",
      "library:persona:manage",
      "library:lead-source:view",
      "library:lead-source:manage",
      "lookup:view",
      "lookup:manage",
      "library:university:view",
      "library:university:manage",
      "product:view",
      "product:manage",
      "customer-request-type:view",
      "customer-request-type:manage",
    ]),
  },
  {
    id: "admin-pipeline",
    path: "/admin/pipeline",
    label: navText.pipelineSettings,
    group: "management",
    order: 280,
    icon: Settings2,
    access: any([
      "pipeline:config:view",
      "pipeline:config:manage",
      "pipeline:transition:view",
      "pipeline:transition:manage",
    ]),
  },
  {
    id: "admin-email-settings",
    path: "/admin/email-settings",
    label: navText.emailSettings,
    group: "management",
    order: 285,
    icon: Mail,
    access: any(["organization:manage"]),
    showInNavigation: false,
  },
  {
    id: "admin-execution-pipelines",
    path: "/admin/execution-pipelines",
    label: navText.executionPipelines,
    group: "management",
    order: 289,
    icon: Settings2,
    access: any(["execution-pipeline:view"]),
  },
  {
    id: "admin-notifications",
    path: "/admin/notifications",
    label: "تنظیمات اعلان‌ها",
    group: "management",
    order: 287,
    icon: Bell,
    access: any(["notification:manage"]),
  },
  {
    id: "admin-audit-logs",
    path: "/admin/audit-logs",
    label: navText.auditLogs,
    group: "management",
    order: 290,
    icon: History,
    access: any(["audit-log:view"]),
  },

  {
    id: "account-security",
    path: "/account/security",
    label: navText.accountSecurity,
    group: "account",
    order: 310,
    icon: KeyRound,
    access: authenticated,
  },
  {
    id: "account-usage",
    path: "/account/usage",
    label: navText.usageAndQuota,
    group: "account",
    order: 320,
    icon: Gauge,
    access: authenticated,
  },
] as const

export const navigationGroups: readonly NavigationGroupKey[] = [
  "operations",
  "management",
  "account",
]

export function getNavigationGroupLabel(group: NavigationGroupKey) {
  return uiText.navigation.groups[group]
}

export function getRouteByPath(pathname: string) {
  return [...appMenuRoutes]
    .sort((left, right) => right.path.length - left.path.length)
    .find(
      (route) =>
        pathname === route.path ||
        (route.path !== "/dashboard" && pathname.startsWith(`${route.path}/`))
    )
}
