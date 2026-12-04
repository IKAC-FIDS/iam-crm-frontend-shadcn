import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { cleanup, render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { MemoryRouter } from "react-router-dom"
import { afterEach, describe, expect, it, vi } from "vitest"
import type { Task } from "../types/task.types"
import { TaskRequestLinks } from "./TaskRequestLinks"

const mocks = vi.hoisted(() => ({ unlink: vi.fn(), permissions: ["customer-request:link"] }))
vi.mock("@/store/authStore", () => ({ useAuthStore: (select: (state: unknown) => unknown) => select({ user: { permissions: mocks.permissions } }) }))
vi.mock("@/features/customerRequests/customerRequests.api", () => ({ internalRequestApi: { unlink: mocks.unlink } }))
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }))
afterEach(() => { cleanup(); vi.clearAllMocks(); mocks.permissions = ["customer-request:link"] })

const task = { id: "t1", customerRequests: [{ id: "r1", linkId: "l1", title: "درخواست آزمایشی", trackingNumber: "CR-1", companyId: "c1", status: "IN_PROGRESS" }] } as Task
function renderLinks() {
  render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><TaskRequestLinks task={task} /></MemoryRouter></QueryClientProvider>)
}
describe("task request unlink", () => {
  it("requires confirmation and calls the existing request-scoped unlink endpoint", async () => {
    mocks.unlink.mockResolvedValue({ success: true })
    const user = userEvent.setup()
    renderLinks()
    await user.click(screen.getByRole("button", { name: "حذف پیوند" }))
    expect(mocks.unlink).not.toHaveBeenCalled()
    await user.click(screen.getAllByRole("button", { name: "حذف پیوند" }).at(-1)!)
    await waitFor(() => expect(mocks.unlink).toHaveBeenCalledWith("r1", "l1", "حذف پیوند از جزئیات کار"))
  })
  it("hides unlink without the request linking permission", () => {
    mocks.permissions = []
    renderLinks()
    expect(screen.queryByRole("button", { name: "حذف پیوند" })).not.toBeInTheDocument()
    expect(screen.getByRole("link")).toHaveAttribute("href", "/customer-requests/r1")
  })
})
