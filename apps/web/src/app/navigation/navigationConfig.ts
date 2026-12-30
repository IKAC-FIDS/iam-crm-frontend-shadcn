import type { LucideIcon } from "lucide-react"
import { FolderOpen, ListChecks } from "lucide-react"

import type { AuthUser } from "@/store/authStore"
import { uiText } from "@/config/uiText"

import { getVisibleMenuRoutes } from "./routeNavigation"
import type { AppMenuRoute } from "./routeRegistry"
import {
  portalAccountRouteIds,
  portalHomeRouteId,
  portalSectionDefinitions,
  portalUtilityRouteId,
  portalWorkspaceRouteIds,
} from "./portalSections"

export interface NavigationQuickAction {
  id: string
  label: string
  href: string
  icon?: LucideIcon
  requiredPermissions?: readonly string[]
}

export interface NavigationDestination extends AppMenuRoute {
  description: string
  badge?: string | number
  disabled?: boolean
  quickActions?: readonly NavigationQuickAction[]
}

export interface NavigationLinkItem {
  id: string
  kind: "link"
  label: string
  description: string
  icon: LucideIcon
  route: NavigationDestination
}

export interface NavigationSection {
  id: string
  label: string
  icon: LucideIcon
  routes: NavigationDestination[]
}

export interface PortalNavigation {
  home: NavigationLinkItem | null
  workspace: NavigationLinkItem[]
  sections: NavigationSection[]
  notifications: NavigationDestination | null
  account: NavigationDestination[]
  labels: {
    workspace: string
    portalSections: string
    account: string
    portalTitle: string
    portalSubtitle: string
    notifications: string
  }
}

const routeDescriptions: Record<string, string> = {
  "customer-requests": "درخواست‌های ثبت‌شده مشتریان",
  companies: "مدیریت حساب‌های مشتری",
  opportunities: "پیگیری چرخه و مراحل فروش",
  tasks: "اقدام‌ها و کارهای روزانه",
  meetings: "برنامه‌ریزی و مدیریت جلسات",
  "follow-ups": "پیگیری اقدام‌های زمان‌بندی‌شده",
  notifications: "اعلان‌ها و رویدادهای مهم",
  people: "مخاطبان و افراد سازمانی",
  activities: "تاریخچه تعاملات مشتری",
  reports: "شاخص‌ها و گزارش‌های فروش",
  "technical-library": "نسخه‌ها، اسناد، فایل‌ها و لینک‌های فنی",
  "technical-collaboration": "گفتگوها و موضوع‌های تخصصی تیم فنی",
  execution: "پرونده‌ها و پایپلاین‌های اجرایی پس از فروش",
  "admin-execution-pipelines": "تعریف پایپلاین‌های نصب، راه‌اندازی و نگهداری",
  "admin-users": "کاربران و وضعیت دسترسی",
  "admin-teams": "ساختار و اعضای تیم‌ها",
  "admin-exchange-rates": "نرخ‌های ارز سازمان",
  "admin-permissions": "نقش‌ها و مجوزها",
  "admin-libraries": "داده‌های مرجع و انواع درخواست مشتری",
  "admin-pipeline": "مراحل و قوانین انتقال",
  "admin-audit-logs": "ردیابی تغییرات و رویدادها",
  "admin-timesheets": "بررسی و تأیید کارکرد اعضای تیم",
  "admin-timesheet-reports": "گزارش تجمیعی عملکرد کارکنان",
  "admin-work-schedules": "تنظیم ساعات و روزهای کاری سازمان",
  "admin-notifications": "قالب‌ها، قوانین و کانال‌های اعلان",
  "account-timesheets": "ثبت و مشاهده ساعات کاری",
  "account-leave": "درخواست‌ها و سوابق مرخصی",
  "account-security": "رمز عبور، Passkey و نشست‌ها",
  "account-usage": "مصرف منابع و سهمیه‌ها",
  collaboration: "گفتگوها و فضای همکاری تیمی",
  dashboard: "نمای کلی شاخص‌ها و فعالیت‌ها",
}

export function getNavigationRouteDescription(routeId: string) {
  return routeDescriptions[routeId] ?? "ورود به این بخش"
}

function withPresentation(route: AppMenuRoute): NavigationDestination {
  return { ...route, description: getNavigationRouteDescription(route.id) }
}

function toLinkItem(route: AppMenuRoute): NavigationLinkItem {
  return {
    id: route.id,
    kind: "link",
    label: route.label,
    description: getNavigationRouteDescription(route.id),
    icon: route.icon ?? ListChecks,
    route: withPresentation(route),
  }
}

function pickRoutes(
  visibleRoutes: readonly AppMenuRoute[],
  ids: readonly string[]
) {
  const byId = new Map(visibleRoutes.map((route) => [route.id, route]))
  return ids
    .map((id) => byId.get(id))
    .filter((route): route is AppMenuRoute => Boolean(route))
}

export function getNavigationMenu(
  user: AuthUser | null | undefined
): PortalNavigation {
  const routes = getVisibleMenuRoutes(user)

  const homeRoute = pickRoutes(routes, [portalHomeRouteId])[0]
  const home = homeRoute ? toLinkItem(homeRoute) : null
  const workspace = pickRoutes(routes, portalWorkspaceRouteIds).map(toLinkItem)
  const notifications =
    pickRoutes(routes, [portalUtilityRouteId])[0] ?? null
  const account = pickRoutes(routes, portalAccountRouteIds).map(
    withPresentation
  )

  const assignedIds = new Set<string>([
    portalHomeRouteId,
    ...portalWorkspaceRouteIds,
    portalUtilityRouteId,
    ...portalAccountRouteIds,
    ...portalSectionDefinitions.flatMap((section) => [...section.routeIds]),
  ])

  const sections: NavigationSection[] = portalSectionDefinitions
    .map((section) => ({
      id: section.id,
      label: section.label,
      icon: section.icon,
      routes: pickRoutes(routes, section.routeIds).map(withPresentation),
    }))
    .filter((section) => section.routes.length > 0)

  const otherRoutes = routes
    .filter((route) => !assignedIds.has(route.id))
    .map(withPresentation)

  if (otherRoutes.length > 0) {
    sections.push({
      id: "other",
      label: uiText.navigation.groups.other,
      icon: FolderOpen,
      routes: otherRoutes,
    })
  }

  return {
    home,
    workspace,
    sections,
    notifications: notifications ? withPresentation(notifications) : null,
    account,
    labels: {
      workspace: uiText.navigation.workspaceLabel,
      portalSections: uiText.navigation.portalSectionsLabel,
      account: uiText.navigation.accountLabel,
      portalTitle: uiText.navigation.portalTitle,
      portalSubtitle: uiText.navigation.portalSubtitle,
      notifications: uiText.common.notifications,
    },
  }
}
