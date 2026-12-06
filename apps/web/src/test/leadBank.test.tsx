import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { MemoryRouter } from "react-router-dom"
import { beforeEach, expect, it, vi } from "vitest"
import { LeadBankPage } from "@/features/admin/leadBank/LeadBankPage"
import { api } from "@/lib/api"
import { useAuthStore } from "@/store/authStore"
import { response, user } from "./fixtures"

vi.mock("@/lib/api", () => ({ api: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() } }))
const row = { id: "lead-1", legalName: "شرکت سرنخ نمونه", nationalId: "01012345678", industryId: "industry-1", industry: { id: "industry-1", name: "فناوری اطلاعات" }, revision: 3, status: "READY", companyId: null }
function mount(permissions = ["library:lead-bank:view", "library:lead-bank:manage", "library:lead-bank:convert"]) {
  useAuthStore.setState({ user: { ...user, permissions }, status: "authenticated" })
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}><MemoryRouter initialEntries={["/admin/libraries/leads"]}><LeadBankPage /></MemoryRouter></QueryClientProvider>)
}
beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(api.get).mockImplementation(async url => {
    if (url === "/lead-bank/industries") return response([{ id: "industry-1", name: "فناوری اطلاعات" }])
    if (url === "/lead-bank/owners") return response([{ id: "owner-1", fullName: "مالک نمونه" }])
    return response({ data: [row], meta: { page: 1, limit: 20, total: 1, totalPages: 1 } })
  })
  vi.mocked(api.post).mockImplementation(async url => response(String(url).endsWith("/lookup") ? { nationalId: "01012345678", legalName: "نام ثبتی شرکت" } : { companyId: "company-1", alreadyConverted: false }))
})
it("does not fetch data without view permission", () => {
  mount([])
  expect(screen.getByRole("alert")).toHaveTextContent("مجوز مشاهده")
  expect(api.get).not.toHaveBeenCalled()
})
it("keeps edit, delete and transfer hidden for a read-only role", async () => {
  mount(["library:lead-bank:view"])
  expect(await screen.findByText(row.legalName)).toBeInTheDocument()
  expect(screen.queryByRole("button", { name: "انتقال به پایپلاین" })).not.toBeInTheDocument()
  expect(screen.queryByLabelText(`حذف ${row.legalName}`)).not.toBeInTheDocument()
})
it("requires successful lookup and an owner before transfer; sends the revision", async () => {
  mount()
  await userEvent.click(await screen.findByRole("button", { name: "انتقال به پایپلاین" }))
  const submit = screen.getByRole("button", { name: "تأیید و انتقال" })
  expect(submit).toBeDisabled()
  expect(screen.getByLabelText("شناسه ملی الزامی")).toHaveValue("01012345678")
  await userEvent.selectOptions(await screen.findByLabelText("مالک شرکت"), "owner-1")
  expect(submit).toBeDisabled()
  await userEvent.click(screen.getByRole("button", { name: "استعلام شناسه ملی" }))
  expect(await screen.findByText("نام ثبتی شرکت")).toBeInTheDocument()
  expect(submit).toBeEnabled()
  await userEvent.click(submit)
  await waitFor(() => expect(api.post).toHaveBeenCalledWith("/lead-bank/lead-1/convert", { nationalId: "01012345678", ownerId: "owner-1", industryId: "industry-1", expectedRevision: 3 }))
})
it("invalidates a previous registry preview when the national ID changes", async () => {
  mount()
  await userEvent.click(await screen.findByRole("button", { name: "انتقال به پایپلاین" }))
  await userEvent.selectOptions(await screen.findByLabelText("مالک شرکت"), "owner-1")
  await userEvent.click(screen.getByRole("button", { name: "استعلام شناسه ملی" }))
  await screen.findByText("نام ثبتی شرکت")
  await userEvent.type(screen.getByLabelText("شناسه ملی الزامی"), "9")
  expect(screen.getByRole("button", { name: "تأیید و انتقال" })).toBeDisabled()
  expect(screen.queryByText("نام ثبتی شرکت")).not.toBeInTheDocument()
})
it("asks for confirmation before deleting and includes the revision", async () => {
  vi.mocked(api.delete).mockResolvedValue(response({ deleted: true }))
  mount()
  await userEvent.click(await screen.findByLabelText(`حذف ${row.legalName}`))
  expect(api.delete).not.toHaveBeenCalled()
  await userEvent.click(screen.getByRole("button", { name: "حذف سرنخ", exact: true }))
  await waitFor(() => expect(api.delete).toHaveBeenCalledWith("/lead-bank/lead-1", { data: { expectedRevision: 3 } }))
})
