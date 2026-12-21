import { describe, expect, it } from "vitest"

import type { AuthUser } from "@/store/authStore"
import { getVisibleMenuRoutes, isMenuRouteActive } from "@/app/navigation/routeNavigation"

function user(permissions: string[]): AuthUser {
  return {
    id: "u1",
    fullName: "کاربر",
    email: "u@example.test",
    role: "REP",
    team: null,
    teamId: null,
    teamCode: null,
    teamName: null,
    permissions,
    organizationId: "org-a",
    roleId: null,
    roleCode: "REP",
    roleName: "کارشناس",
  }
}

describe("execution navigation", () => {
  it("shows the execution workspace with case view permission", () => {
    const routes = getVisibleMenuRoutes(user(["execution-case:view"]))
    const route = routes.find((item) => item.id === "execution")
    expect(route).toMatchObject({ path: "/execution", group: "operations" })
    expect(route?.access).toEqual({
      type: "permissions",
      mode: "any",
      permissions: ["execution-case:view"],
    })
  })

  it("keeps pipeline settings hidden from case-only users", () => {
    const ids = getVisibleMenuRoutes(user(["execution-case:view"])).map((route) => route.id)
    expect(ids).not.toContain("admin-execution-pipelines")
    expect(ids).not.toContain("admin-pipeline")
  })

  it("shows pipeline settings for pipeline viewers and keeps it active on child paths", () => {
    const routes = getVisibleMenuRoutes(user(["execution-pipeline:view"]))
    const settings = routes.find((route) => route.id === "admin-execution-pipelines")
    expect(settings).toMatchObject({ path: "/admin/execution-pipelines", group: "management" })
    expect(isMenuRouteActive("/execution", "/execution/cases/case-1")).toBe(true)
    expect(isMenuRouteActive("/admin/execution-pipelines", "/admin/execution-pipelines")).toBe(true)
  })
})
