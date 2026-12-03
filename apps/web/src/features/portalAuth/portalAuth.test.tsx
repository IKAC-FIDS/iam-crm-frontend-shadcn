import { beforeEach, describe, expect, it } from "vitest"
import { render, screen } from "@testing-library/react"
import { MemoryRouter, Route, Routes } from "react-router-dom"
import { PortalProtectedRoute } from "./PortalProtectedRoute"
import { usePortalAuthStore } from "./portalAuth.store"
import { queryClient } from "@/lib/queryClient"

describe("portal authentication boundary", () => {
  beforeEach(() => usePortalAuthStore.getState().clear())

  it("keeps authorization revision stable during routine token refresh", () => {
    const session = { accessToken: "first", portalSessionId: "stable-session", user: { id: "u1", fullName: "Customer", email: "customer@example.com", principalType: "CUSTOMER" as const }, activeCompany: { membershipId: "m1", organizationId: "org", companyId: "c1", legalName: "Company", brandName: null, role: "CUSTOMER_ADMIN" as const } }
    usePortalAuthStore.getState().setSession(session)
    const revision = usePortalAuthStore.getState().revision
    usePortalAuthStore.getState().setSession({ ...session, accessToken: "rotated" })
    expect(usePortalAuthStore.getState().revision).toBe(revision)
  })

  it("removes administrator-only data after a role boundary change without clearing CRM data", () => {
    const session = { accessToken: "first", portalSessionId: "sid", user: { id: "u1", fullName: "Customer", email: "customer@example.com", principalType: "CUSTOMER" as const }, activeCompany: { membershipId: "m1", organizationId: "org", companyId: "c1", legalName: "Company", brandName: null, role: "CUSTOMER_ADMIN" as const } }
    usePortalAuthStore.getState().setSession(session)
    const revision = usePortalAuthStore.getState().revision
    queryClient.setQueryData(["portal-company-users", "c1", "admin-scope"], { private: true })
    queryClient.setQueryData(["internal-company", "unchanged"], { retained: true })
    usePortalAuthStore.getState().setSession({ ...session, activeCompany: { ...session.activeCompany, role: "CUSTOMER_USER" } })
    expect(usePortalAuthStore.getState().revision).toBeGreaterThan(revision)
    expect(queryClient.getQueryData(["portal-company-users", "c1", "admin-scope"])).toBeUndefined()
    expect(queryClient.getQueryData(["internal-company", "unchanged"])).toEqual({ retained: true })
  })

  it("redirects an anonymous portal visitor to the portal login", () => {
    render(<MemoryRouter initialEntries={["/portal/home"]}><Routes><Route element={<PortalProtectedRoute />}><Route path="/portal/home" element={<div>portal home</div>} /></Route><Route path="/portal/login" element={<div>portal login</div>} /></Routes></MemoryRouter>)
    expect(screen.getByText("portal login")).toBeInTheDocument()
  })

  it("allows only an authenticated customer session into portal routes", () => {
    usePortalAuthStore.getState().setSession({
      accessToken: "portal-token",
      user: { id: "u1", fullName: "Customer", email: "customer@example.com", principalType: "CUSTOMER" },
      activeCompany: { membershipId: "m1", companyId: "c1", legalName: "Company", brandName: null, role: "CUSTOMER_USER" },
    })
    render(<MemoryRouter initialEntries={["/portal/home"]}><Routes><Route element={<PortalProtectedRoute />}><Route path="/portal/home" element={<div>portal home</div>} /></Route><Route path="/portal/login" element={<div>portal login</div>} /></Routes></MemoryRouter>)
    expect(screen.getByText("portal home")).toBeInTheDocument()
  })

  it("drops the previous company and token when switching session context", () => {
    const store = usePortalAuthStore.getState()
    store.setSession({ accessToken: "old", user: { id: "u1", fullName: "Customer", email: "c@example.com", principalType: "CUSTOMER" }, activeCompany: { membershipId: "m1", companyId: "c1", legalName: "One", brandName: null, role: "CUSTOMER_ADMIN" } })
    usePortalAuthStore.getState().setSession({ accessToken: "new", user: { id: "u1", fullName: "Customer", email: "c@example.com", principalType: "CUSTOMER" }, activeCompany: { membershipId: "m2", companyId: "c2", legalName: "Two", brandName: null, role: "CUSTOMER_USER" } })
    expect(usePortalAuthStore.getState()).toMatchObject({ accessToken: "new", activeCompany: { companyId: "c2", membershipId: "m2" } })
  })

  it("removes portal query data when the active company changes", () => {
    const store = usePortalAuthStore.getState()
    store.setSession({ accessToken: "old", user: { id: "u1", fullName: "Customer", email: "c@example.com", principalType: "CUSTOMER" }, activeCompany: { membershipId: "m1", companyId: "c1", legalName: "One", brandName: null, role: "CUSTOMER_ADMIN" } })
    queryClient.setQueryData(["portal-company", "summary"], { companyId: "c1", secret: true })
    queryClient.setQueryData(["internal-company", "summary"], { companyId: "internal" })

    usePortalAuthStore.getState().setSession({ accessToken: "new", user: { id: "u1", fullName: "Customer", email: "c@example.com", principalType: "CUSTOMER" }, activeCompany: { membershipId: "m2", companyId: "c2", legalName: "Two", brandName: null, role: "CUSTOMER_USER" } })

    expect(queryClient.getQueryData(["portal-company", "summary"])).toBeUndefined()
    expect(queryClient.getQueryData(["internal-company", "summary"])).toEqual({ companyId: "internal" })
  })
})
