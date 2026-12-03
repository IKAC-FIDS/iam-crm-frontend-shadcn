import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { CompanyCustomerAccessSection } from "./CompanyCustomerAccessSection"
import { getCompanyPortalAccess, inviteCustomer, sendCustomerPasswordRecovery, generateCustomerInvitationLink } from "./customerAccess.api"

vi.mock("./customerAccess.api", () => {
 const mocked = {
  getCompanyPortalAccess: vi.fn(),
  inviteCustomer: vi.fn(),
  resendCustomerInvitation: vi.fn(),
  revokeCustomerInvitation: vi.fn(),
  setCompanyPortalAccess: vi.fn(),
  updateCustomerMembership: vi.fn(),
  sendCustomerPasswordRecovery: vi.fn(),
  generateCustomerInvitationLink: vi.fn(),
 }
 return { ...mocked, internalInvitations: (companyId: string) => ({
   invite: (email: string, role: string) => mocked.inviteCustomer(companyId, email, role),
   resend: (id: string) => mocked.resendCustomerInvitation(companyId, id),
   generateLink: (id: string) => mocked.generateCustomerInvitationLink(companyId, id),
   revoke: (id: string) => mocked.revokeCustomerInvitation(companyId, id),
 }), portalInvitations: {}, getPortalUsers: vi.fn(), updatePortalMembership: vi.fn() }
})

const issued = { id: "new-1", normalizedEmail: "customer@example.com", email: "customer@example.com", role: "CUSTOMER_ADMIN" as const, status: "PENDING" as const, createdAt: "2026-01-01T00:00:00Z", expiresAt: "2026-01-04T00:00:00Z", invitationUrl: "https://example.com/portal/invitation/secret", emailDispatchStatus: "FAILED" as const }

describe("CompanyCustomerAccessSection", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(getCompanyPortalAccess).mockResolvedValue({
      portalEnabled: true,
      portalEnabledAt: null,
      memberships: [],
      invitations: [],
    })
    vi.mocked(inviteCustomer).mockResolvedValue(issued)
  })

  it("sends the invitation when the submit button is clicked", async () => {
    const user = userEvent.setup()
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={client}>
        <CompanyCustomerAccessSection companyId="company-1" canManage />
      </QueryClientProvider>
    )

    await user.click(await screen.findByRole("button", { name: "دعوت کاربر" }))
    await user.type(screen.getByRole("textbox"), "customer@example.com")
    await user.selectOptions(screen.getByRole("combobox"), "CUSTOMER_ADMIN")
    await user.click(screen.getByRole("button", { name: "ارسال دعوت" }))

    await waitFor(() => {
      expect(inviteCustomer).toHaveBeenCalledWith(
        "company-1",
        "customer@example.com",
        "CUSTOMER_ADMIN"
      )
    })
    expect(await screen.findByRole("textbox", { name: "لینک عضویت" })).toHaveValue(issued.invitationUrl)
    expect(screen.getByRole("status")).toHaveTextContent("ارسال ایمیل انجام نشد")
    expect(JSON.stringify(client.getQueryCache().getAll().map(query => query.state.data))).not.toContain(issued.invitationUrl)
  })

  it("lets managers email a recovery link to an existing member", async () => {
    vi.mocked(getCompanyPortalAccess).mockResolvedValue({ portalEnabled: true, portalEnabledAt: null, invitations: [], memberships: [{ id: "member-1", role: "CUSTOMER_USER", status: "ACTIVE", activatedAt: null, lastAccessAt: null, user: { id: "u", fullName: "مشتری", email: "customer@example.com", isActive: true } }] })
    const user = userEvent.setup()
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(<QueryClientProvider client={client}><CompanyCustomerAccessSection companyId="company-1" canManage /></QueryClientProvider>)
    await user.click(await screen.findByRole("button", { name: "ارسال لینک بازیابی رمز" }))
    await waitFor(() => expect(sendCustomerPasswordRecovery).toHaveBeenCalledWith("company-1", "member-1"))
  })

  it("requires explicit new issuance for expired invitations", async () => {
    vi.mocked(getCompanyPortalAccess).mockResolvedValue({ portalEnabled: true, portalEnabledAt: null, memberships: [], invitations: [{ id: "expired-1", normalizedEmail: "customer@example.com", role: "CUSTOMER_USER", status: "EXPIRED", expiresAt: "2020-01-01T00:00:00Z", createdAt: "2019-12-29T00:00:00Z" }] })
    const user = userEvent.setup()
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(<QueryClientProvider client={client}><CompanyCustomerAccessSection companyId="company-1" canManage /></QueryClientProvider>)
    expect(await screen.findByText("منقضی‌شده")).toBeVisible()
    expect(screen.queryByRole("button", { name: "ایجاد و کپی لینک جدید" })).not.toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "صدور دعوت‌نامه جدید" }))
    await user.click(screen.getByRole("button", { name: "ادامه" }))
    await waitFor(() => expect(inviteCustomer).toHaveBeenCalledWith("company-1", "customer@example.com", "CUSTOMER_USER"))
  })

  it("confirms manual replacement and never requests an email resend", async () => {
    vi.mocked(generateCustomerInvitationLink).mockResolvedValue({ ...issued, emailDispatchStatus: "NOT_SENT" })
    vi.mocked(getCompanyPortalAccess).mockResolvedValue({ portalEnabled: true, portalEnabledAt: null, memberships: [], invitations: [{ ...issued, id: "pending-1" }] })
    const user = userEvent.setup()
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(<QueryClientProvider client={client}><CompanyCustomerAccessSection companyId="company-1" canManage /></QueryClientProvider>)
    await user.click(await screen.findByRole("button", { name: "ایجاد و کپی لینک جدید" }))
    expect(generateCustomerInvitationLink).not.toHaveBeenCalled()
    await user.click(screen.getByRole("button", { name: "ادامه" }))
    await waitFor(() => expect(generateCustomerInvitationLink).toHaveBeenCalledWith("company-1", "pending-1"))
  })
})
