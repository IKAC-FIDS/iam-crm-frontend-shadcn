import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { CompanyCustomerAccessSection } from "./CompanyCustomerAccessSection"
import { getCompanyPortalAccess, inviteCustomer, sendCustomerPasswordRecovery, generateCustomerInvitationLink, adminRevokeCustomerMembership, generateCustomerRecoveryLink, activateCustomerAccount } from "./customerAccess.api"

const auth = vi.hoisted(() => ({ role: "REP" }))
vi.mock("@/store/authStore", () => ({ useAuthStore: (select: (state: { user: { role: string } }) => unknown) => select({ user: { role: auth.role } }) }))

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
  adminRevokeCustomerMembership: vi.fn(),
  generateCustomerRecoveryLink: vi.fn(),
  activateCustomerAccount: vi.fn(),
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
    auth.role = "REP"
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
    expect(screen.queryByRole("button", { name: "دریافت لینک بازیابی بدون ایمیل" })).not.toBeInTheDocument()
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

  it("requires a reason before an internal ADMIN can revoke the sole portal administrator", async () => {
    auth.role = "ADMIN"
    vi.mocked(getCompanyPortalAccess).mockResolvedValue({ portalEnabled: true, portalEnabledAt: null, invitations: [], memberships: [{ id: "member-1", role: "CUSTOMER_ADMIN", status: "ACTIVE", activatedAt: null, lastAccessAt: null, user: { id: "u", fullName: "مدیر مشتری", email: "customer@example.com", isActive: true } }] })
    const user = userEvent.setup()
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(<QueryClientProvider client={client}><CompanyCustomerAccessSection companyId="company-1" canManage /></QueryClientProvider>)
    await user.click(await screen.findByRole("button", { name: "حذف عضویت با ثبت دلیل" }))
    expect(screen.getByText(/مدیر فعال پرتال نخواهد داشت/)).toBeVisible()
    expect(screen.getByRole("button", { name: "تأیید حذف عضویت" })).toBeDisabled()
    await user.type(screen.getByLabelText("دلیل حذف عضویت (الزامی)"), "پایان همکاری مشتری")
    await user.click(screen.getByRole("button", { name: "تأیید حذف عضویت" }))
    await waitFor(() => expect(adminRevokeCustomerMembership).toHaveBeenCalledWith("company-1", "member-1", "پایان همکاری مشتری"))
  })

  it("obtains a manual recovery link for the sole admin without email or revocation", async () => {
    auth.role = "ADMIN"
    const link = { recoveryUrl: "https://example.com/portal/reset-password/private-token", email: "customer@example.com", expiresAt: "2027-01-01T00:00:00Z" }
    vi.mocked(generateCustomerRecoveryLink).mockResolvedValue(link)
    vi.mocked(getCompanyPortalAccess).mockResolvedValue({ portalEnabled: true, portalEnabledAt: null, invitations: [], memberships: [{ id: "member-1", role: "CUSTOMER_ADMIN", status: "ACTIVE", activatedAt: null, lastAccessAt: null, user: { id: "u", fullName: "مدیر مشتری", email: "customer@example.com", isActive: true } }] })
    const user = userEvent.setup()
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(<QueryClientProvider client={client}><CompanyCustomerAccessSection companyId="company-1" canManage /></QueryClientProvider>)
    await user.click(await screen.findByRole("button", { name: "دریافت لینک بازیابی بدون ایمیل" }))
    expect(screen.getByRole("button", { name: "صدور لینک بازیابی" })).toBeDisabled()
    await user.type(screen.getByLabelText("دلیل بازیابی (الزامی)"), "فراموشی رمز و نرسیدن ایمیل")
    await user.click(screen.getByRole("button", { name: "صدور لینک بازیابی" }))
    expect(await screen.findByRole("textbox", { name: "آدرس بازیابی رمز" })).toHaveValue(link.recoveryUrl)
    expect(generateCustomerRecoveryLink).toHaveBeenCalledWith("company-1", "member-1", "فراموشی رمز و نرسیدن ایمیل")
    expect(sendCustomerPasswordRecovery).not.toHaveBeenCalled()
    expect(adminRevokeCustomerMembership).not.toHaveBeenCalled()
    expect(JSON.stringify(client.getQueryCache().getAll().map(query => query.state.data))).not.toContain(link.recoveryUrl)
  })

  it("distinguishes an inactive account and requires an ADMIN reason to activate it", async () => {
    auth.role = "ADMIN"
    const data = { portalEnabled: true, portalEnabledAt: null, invitations: [], memberships: [{ id: "member-1", role: "CUSTOMER_ADMIN" as const, status: "ACTIVE" as const, activatedAt: null, lastAccessAt: null, user: { id: "u", fullName: "مدیر مشتری", email: "customer@example.com", isActive: false } }] }
    vi.mocked(getCompanyPortalAccess).mockResolvedValue(data)
    vi.mocked(activateCustomerAccount).mockImplementation(async () => {
      const active = { ...data, memberships: [{ ...data.memberships[0]!, user: { ...data.memberships[0]!.user, isActive: true } }] }
      vi.mocked(getCompanyPortalAccess).mockResolvedValue(active)
      return active
    })
    const user = userEvent.setup()
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(<QueryClientProvider client={client}><CompanyCustomerAccessSection companyId="company-1" canManage /></QueryClientProvider>)
    expect(await screen.findByText("حساب غیرفعال؛ ورود مسدود است")).toBeVisible()
    expect(screen.getByText("عضویت فعال")).toBeVisible()
    expect(screen.getByRole("button", { name: "دریافت لینک بازیابی بدون ایمیل" })).toBeDisabled()
    await user.click(screen.getByRole("button", { name: "فعال‌سازی حساب با ثبت دلیل" }))
    expect(screen.getByRole("button", { name: "تأیید فعال‌سازی حساب" })).toBeDisabled()
    await user.type(screen.getByLabelText("دلیل فعال‌سازی (الزامی)"), "بررسی هویت و تأیید فعال‌سازی")
    await user.click(screen.getByRole("button", { name: "تأیید فعال‌سازی حساب" }))
    await waitFor(() => expect(activateCustomerAccount).toHaveBeenCalledWith("company-1", "member-1", "بررسی هویت و تأیید فعال‌سازی"))
    expect(await screen.findByText("حساب فعال")).toBeVisible()
    expect(screen.getByRole("button", { name: "دریافت لینک بازیابی بدون ایمیل" })).toBeEnabled()
  })

  it("does not offer account activation to a non-ADMIN manager", async () => {
    vi.mocked(getCompanyPortalAccess).mockResolvedValue({ portalEnabled: true, portalEnabledAt: null, invitations: [], memberships: [{ id: "m", role: "CUSTOMER_USER", status: "ACTIVE", activatedAt: null, lastAccessAt: null, user: { id: "u", fullName: "مشتری", email: "c@example.com", isActive: false } }] })
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(<QueryClientProvider client={client}><CompanyCustomerAccessSection companyId="c" canManage /></QueryClientProvider>)
    expect(await screen.findByText("حساب غیرفعال؛ ورود مسدود است")).toBeVisible()
    expect(screen.queryByRole("button", { name: "فعال‌سازی حساب با ثبت دلیل" })).not.toBeInTheDocument()
  })
})
