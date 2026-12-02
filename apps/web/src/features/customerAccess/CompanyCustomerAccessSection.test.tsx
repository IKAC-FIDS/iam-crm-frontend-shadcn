import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { CompanyCustomerAccessSection } from "./CompanyCustomerAccessSection"
import { getCompanyPortalAccess, inviteCustomer, sendCustomerPasswordRecovery, resendCustomerInvitation } from "./customerAccess.api"

vi.mock("./customerAccess.api", () => ({
  getCompanyPortalAccess: vi.fn(),
  inviteCustomer: vi.fn(),
  resendCustomerInvitation: vi.fn(),
  revokeCustomerInvitation: vi.fn(),
  setCompanyPortalAccess: vi.fn(),
  updateCustomerMembership: vi.fn(),
  sendCustomerPasswordRecovery: vi.fn(),
}))

describe("CompanyCustomerAccessSection", () => {
  beforeEach(() => {
    vi.mocked(getCompanyPortalAccess).mockResolvedValue({
      portalEnabled: true,
      portalEnabledAt: null,
      memberships: [],
      invitations: [],
    })
    vi.mocked(inviteCustomer).mockResolvedValue({})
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
  })

  it("lets managers email a recovery link to an existing member", async () => {
    vi.mocked(getCompanyPortalAccess).mockResolvedValue({ portalEnabled: true, portalEnabledAt: null, invitations: [], memberships: [{ id: "member-1", role: "CUSTOMER_USER", status: "ACTIVE", activatedAt: null, lastAccessAt: null, user: { id: "u", fullName: "مشتری", email: "customer@example.com", isActive: true } }] })
    const user = userEvent.setup()
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(<QueryClientProvider client={client}><CompanyCustomerAccessSection companyId="company-1" canManage /></QueryClientProvider>)
    await user.click(await screen.findByRole("button", { name: "ارسال لینک بازیابی رمز" }))
    await waitFor(() => expect(sendCustomerPasswordRecovery).toHaveBeenCalledWith("company-1", "member-1"))
  })

  it("shows expired invitations and allows sending a replacement", async () => {
    vi.mocked(resendCustomerInvitation).mockResolvedValue({})
    vi.mocked(getCompanyPortalAccess).mockResolvedValue({ portalEnabled: true, portalEnabledAt: null, memberships: [], invitations: [{ id: "expired-1", normalizedEmail: "customer@example.com", role: "CUSTOMER_USER", expiresAt: "2020-01-01T00:00:00Z", createdAt: "2019-12-29T00:00:00Z" }] })
    const user = userEvent.setup()
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(<QueryClientProvider client={client}><CompanyCustomerAccessSection companyId="company-1" canManage /></QueryClientProvider>)
    expect(await screen.findByText(/برخی دعوت‌نامه‌ها منقضی شده‌اند/)).toBeVisible()
    await user.click(screen.getByRole("button", { name: "ارسال مجدد" }))
    await waitFor(() => expect(resendCustomerInvitation).toHaveBeenCalledWith("company-1", "expired-1"))
  })
})
