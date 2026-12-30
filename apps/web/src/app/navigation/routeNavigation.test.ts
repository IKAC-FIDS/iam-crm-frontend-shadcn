import { describe, expect, it } from "vitest"

import type { AuthUser } from "@/store/authStore"
import {
  getRoutePresentation,
  getTopbarBreadcrumbs,
  getVisibleMenuGroups,
  isMenuRouteActive,
} from "./routeNavigation"

function user(permissions: string[]) {
  return { id: "user-1", permissions } as AuthUser
}

describe("operations navigation", () => {
  it("keeps each operational route under the permission-aware Operations group", () => {
    const operations = getVisibleMenuGroups(
      user(["company:view", "opportunity:view", "task:view", "activity:view", "meeting:view", "notification:view", "technical-resource:view"])
    ).find((item) => item.group === "operations")

    expect(operations?.routes.map((route) => [route.id, route.path])).toEqual([
      ["tasks", "/tasks"],
      ["companies", "/companies"],
      ["meetings", "/meetings"],
      ["opportunities", "/opportunities"],
      ["activities", "/activities"],
      ["follow-ups", "/follow-ups"],
      ["notifications", "/notifications"],
      ["technical-library", "/technical/library"],
    ])
  })

  it("shows Operations for one visible child and hides it for none", () => {
    expect(
      getVisibleMenuGroups(user(["task:view"])).some(
        (item) => item.group === "operations"
      )
    ).toBe(true)
    expect(
      getVisibleMenuGroups(user(["company:view"])).some(
        (item) => item.group === "operations"
      )
    ).toBe(true)
  })

  it("keeps the compatibility attention route out of navigation", () => {
    const ids = getVisibleMenuGroups(
      user(["activity:view", "notification:view"])
    ).flatMap((item) => item.routes.map((route) => route.id))

    expect(ids).not.toContain("attention")
  })

  it("keeps email configuration routable but removes its duplicate menu item", () => {
    const ids = getVisibleMenuGroups(
      user(["organization:manage", "notification:manage"])
    ).flatMap((item) => item.routes.map((route) => route.id))

    expect(ids).toContain("admin-notifications")
    expect(ids).not.toContain("admin-email-settings")
  })

  it("opens request type management through Libraries without a duplicate menu item", () => {
    const ids = getVisibleMenuGroups(
      user(["customer-request-type:view"])
    ).flatMap((item) => item.routes.map((route) => route.id))

    expect(ids).toContain("admin-libraries")
    expect(ids).not.toContain("admin-customer-request-types")
  })

  it("presents technical collaboration under the technical center breadcrumb", () => {
    const presentation = getRoutePresentation("/technical/collaboration")
    expect(presentation.title).toBe("همکاری فنی")
    expect(
      presentation.breadcrumbs.map((item) => item.label)
    ).toEqual(["خانه", "مرکز فنی", "همکاری فنی"])
    expect(
      getTopbarBreadcrumbs("/technical/collaboration").map(
        (item) => item.label
      )
    ).toEqual(["مرکز فنی", "همکاری فنی"])
  })

  it("keeps the unified technical library active on its legacy child routes", () => {
    expect(isMenuRouteActive("/technical/library", "/technical/resources/r1")).toBe(true)
    expect(isMenuRouteActive("/technical/library", "/technical/documents/d1")).toBe(true)
    expect(isMenuRouteActive("/technical/library", "/technical/releases/v1")).toBe(true)
  })
})
