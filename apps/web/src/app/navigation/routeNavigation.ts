import type { AuthUser } from "@/store/authStore"
import { uiText } from "@/config/uiText"
import { getPortalGroupLabelForRouteId } from "./portalSections"
import { canAccessRoute } from "./routeAccess"
import {
  appMenuRoutes,
  getNavigationGroupLabel,
  getRouteByPath,
  navigationGroups,
} from "./routeRegistry"

export function getVisibleMenuRoutes(user: AuthUser | null | undefined) {
  return appMenuRoutes
    .filter((route) => canAccessRoute(user, route.access))
    .filter((route) => route.showInNavigation !== false)
    .sort((left, right) => left.order - right.order)
}

export function getVisibleTopLevelRoutes(user: AuthUser | null | undefined) {
  return getVisibleMenuRoutes(user).filter((route) => route.group === null)
}

export function getVisibleMenuGroups(user: AuthUser | null | undefined) {
  const routes = getVisibleMenuRoutes(user)

  return navigationGroups
    .map((group) => ({
      group,
      label: getNavigationGroupLabel(group),
      routes: routes.filter((route) => route.group === group),
    }))
    .filter((entry) => entry.routes.length > 0)
}

export function isMenuRouteActive(routePath: string, pathname: string) {
  if (
    routePath === "/technical/library" &&
    ["/technical/releases", "/technical/documents", "/technical/resources"].some(
      (path) => pathname === path || pathname.startsWith(`${path}/`)
    )
  )
    return true
  return (
    pathname === routePath ||
    (routePath !== "/dashboard" && pathname.startsWith(`${routePath}/`))
  )
}

export interface AppBreadcrumb {
  label: string
  to?: string
}

export function getRoutePresentation(pathname: string) {
  if (pathname === "/account/profile") {
    return {
      title: uiText.common.profile,
      breadcrumbs: [
        { label: uiText.common.home, to: "/dashboard" },
        { label: uiText.navigation.groups.account },
        { label: uiText.common.profile },
      ] as AppBreadcrumb[],
    }
  }

  const route = getRouteByPath(pathname)

  if (!route) {
    return {
      title: uiText.navigation.dashboard,
      breadcrumbs: [
        { label: uiText.common.home, to: "/dashboard" },
      ] as AppBreadcrumb[],
    }
  }

  if (route.path === "/dashboard") {
    return {
      title: route.label,
      breadcrumbs: [
        { label: uiText.common.home, to: "/dashboard" },
        { label: route.label },
      ] as AppBreadcrumb[],
    }
  }

  const groupLabel = route.group
    ? getPortalGroupLabelForRouteId(route.id) ||
      getNavigationGroupLabel(route.group)
    : uiText.common.home

  return {
    title: route.label,
    breadcrumbs: [
      { label: uiText.common.home, to: "/dashboard" },
      { label: groupLabel },
      { label: route.label },
    ] as AppBreadcrumb[],
  }
}

export function getTopbarBreadcrumbs(pathname: string, search = "") {
  if (
    pathname === "/attention" &&
    new URLSearchParams(search).get("tab") === "notifications"
  ) {
    return [
      { label: uiText.navigation.groups.utilities },
      { label: uiText.common.notifications },
    ]
  }
  const { breadcrumbs } = getRoutePresentation(pathname)
  return breadcrumbs.length > 2 ? breadcrumbs.slice(-2) : breadcrumbs
}
