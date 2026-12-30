import { describe, expect, it } from "vitest"

import { user } from "@/test/fixtures"
import type { AuthUser } from "@/store/authStore"
import { appMenuRoutes } from "./routeRegistry"

import { getNavigationMenu } from "./navigationConfig"

function allPermissions() {
  const permissions = new Set<string>()
  for (const route of appMenuRoutes) {
    if (route.access.type === "permissions") {
      for (const permission of route.access.permissions) {
        permissions.add(permission)
      }
    }
  }
  return [...permissions]
}

function authorizedUser(permissions: string[]): AuthUser {
  return { ...user, permissions }
}

describe("portal navigation menu", () => {
  it("builds the Velora-style primary, organization and utility groups", () => {
    const menu = getNavigationMenu(authorizedUser(allPermissions()))

    expect(menu.home?.route.id).toBe("dashboard")
    expect(menu.workspace.map((item) => item.route.id)).toEqual([
      "collaboration",
    ])
    expect(menu.notifications?.id).toBe("notifications")
    expect(menu.sections.map((section) => section.id)).toEqual([
      "sales",
      "planning",
      "technical",
      "workforce",
      "organization",
      "configuration",
    ])
    expect(
      menu.sections.map((section) => [
        section.id,
        section.routes.map((route) => route.id),
      ])
    ).toEqual([
      [
        "sales",
        [
          "companies",
          "opportunities",
          "people",
          "activities",
          "customer-requests",
          "reports",
        ],
      ],
      ["planning", ["tasks", "meetings", "follow-ups"]],
      [
        "technical",
        ["execution", "technical-library", "technical-collaboration"],
      ],
      [
        "workforce",
        ["admin-work-schedules", "admin-timesheets", "admin-timesheet-reports"],
      ],
      [
        "organization",
        [
          "admin-users",
          "admin-teams",
          "admin-permissions",
          "admin-audit-logs",
        ],
      ],
      [
        "configuration",
        [
          "admin-libraries",
          "admin-pipeline",
          "admin-execution-pipelines",
          "admin-exchange-rates",
          "admin-notifications",
        ],
      ],
    ])
    expect(menu.account.map((route) => route.id)).toEqual([
      "account-security",
      "account-usage",
      "account-timesheets",
      "account-leave",
    ])
  })

  it("keeps every visible route reachable and preserves permission filtering", () => {
    const fullMenu = getNavigationMenu(authorizedUser(allPermissions()))
    const allRouteIds = [
      ...(fullMenu.home ? [fullMenu.home.route.id] : []),
      ...fullMenu.workspace.map((item) => item.route.id),
      ...(fullMenu.notifications ? [fullMenu.notifications.id] : []),
      ...fullMenu.sections.flatMap((section) =>
        section.routes.map((route) => route.id)
      ),
      ...fullMenu.account.map((route) => route.id),
    ]
    expect(new Set(allRouteIds).size).toBe(allRouteIds.length)
    expect(new Set(allRouteIds)).toEqual(
      new Set([
        "dashboard",
        "collaboration",
        "notifications",
        "companies",
        "opportunities",
        "people",
        "activities",
        "customer-requests",
        "reports",
        "tasks",
        "meetings",
        "follow-ups",
        "execution",
        "technical-library",
        "technical-collaboration",
        "admin-work-schedules",
        "admin-timesheets",
        "admin-timesheet-reports",
        "admin-users",
        "admin-teams",
        "admin-permissions",
        "admin-audit-logs",
        "admin-libraries",
        "admin-pipeline",
        "admin-execution-pipelines",
        "admin-exchange-rates",
        "admin-notifications",
        "account-security",
        "account-usage",
        "account-timesheets",
        "account-leave",
      ])
    )

    const restricted = getNavigationMenu(
      authorizedUser(["company:view", "task:view"])
    )
    expect(restricted.home?.route.id).toBe("dashboard")
    expect(restricted.workspace).toEqual([])
    expect(restricted.notifications).toBeNull()
    expect(restricted.sections.map((section) => section.id)).toEqual([
      "sales",
      "planning",
    ])
    expect(
      restricted.sections
        .find((section) => section.id === "sales")
        ?.routes.map((route) => route.id)
    ).toEqual(["companies"])
    expect(restricted.account.map((route) => route.id)).toEqual([
      "account-security",
      "account-usage",
    ])
  })

  it("shows technical collaboration under the technical center only with collaboration:view", () => {
    const menu = getNavigationMenu(
      authorizedUser(["collaboration:view"])
    )
    const technical = menu.sections.find(
      (section) => section.id === "technical"
    )
    expect(technical?.label).toBe("مرکز فنی")
    expect(
      technical?.routes.map((route) => [route.id, route.path, route.label])
    ).toEqual([
      ["technical-collaboration", "/technical/collaboration", "همکاری فنی"],
    ])

    const otherTechnicalUser = getNavigationMenu(
      authorizedUser(["technical-resource:view"])
    )
    expect(
      otherTechnicalUser.sections
        .find((section) => section.id === "technical")
        ?.routes.map((route) => route.id)
    ).toEqual(["technical-library"])
  })

  it("keeps notification settings separate from the notifications utility", () => {
    const menu = getNavigationMenu(authorizedUser(allPermissions()))
    const configuration = menu.sections.find(
      (section) => section.id === "configuration"
    )
    expect(menu.notifications?.id).toBe("notifications")
    expect(
      configuration?.routes.map((route) => route.id)
    ).toContain("admin-notifications")
    expect(menu.workspace.map((item) => item.route.id)).not.toContain(
      "notifications"
    )
  })

  it("keeps optional account and workforce routes under their nearest groups", () => {
    const menu = getNavigationMenu(
      authorizedUser([
        "timesheet:view",
        "leave:view",
        "organization:manage",
      ])
    )
    expect(
      menu.sections
        .find((section) => section.id === "workforce")
        ?.routes.map((route) => route.id)
    ).toEqual(["admin-work-schedules"])
    expect(menu.account.map((route) => route.id)).toEqual([
      "account-security",
      "account-usage",
      "account-timesheets",
      "account-leave",
    ])
  })
})
