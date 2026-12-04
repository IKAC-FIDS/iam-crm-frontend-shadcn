import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { cleanup, render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { MemoryRouter } from "react-router-dom"
import { afterEach, describe, expect, it, vi } from "vitest"
import { LinkedCustomerRequests } from "./LinkedCustomerRequests"

const mocks = vi.hoisted(() => ({ unlink: vi.fn(), permissions: ["customer-request:link"] }))
vi.mock("@/store/authStore", () => ({ useAuthStore: (select: (state: unknown) => unknown) => select({ user: { permissions: mocks.permissions } }) }))
vi.mock("./customerRequests.api", () => ({ internalRequestApi: { unlink: mocks.unlink } }))
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }))
afterEach(() => { cleanup(); vi.clearAllMocks(); mocks.permissions = ["customer-request:link"] })

function renderLinks() {
  render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><LinkedCustomerRequests requests={[{ id: "r1", linkId: "l1", title: "درخواست آزمایشی", trackingNumber: "CR-1", companyId: "c1", status: "IN_PROGRESS" }]} /></MemoryRouter></QueryClientProvider>)
}
describe("CRM record customer request links", () => {
  it("confirms unlink without deleting either record", async () => {
    mocks.unlink.mockResolvedValue({ success: true })
    const user = userEvent.setup()
    renderLinks()
    await user.click(screen.getByRole("button", { name: "حذف پیوند" }))
    expect(mocks.unlink).not.toHaveBeenCalled()
    await user.click(screen.getAllByRole("button", { name: "حذف پیوند" }).at(-1)!)
    await waitFor(() => expect(mocks.unlink).toHaveBeenCalledWith("r1", "l1", "حذف پیوند از جزئیات رکورد CRM"))
  })
  it("hides mutation without permission and retains the request backlink", () => {
    mocks.permissions = []
    renderLinks()
    expect(screen.queryByRole("button", { name: "حذف پیوند" })).not.toBeInTheDocument()
    expect(screen.getByRole("link")).toHaveAttribute("href", "/customer-requests/r1")
  })
})
