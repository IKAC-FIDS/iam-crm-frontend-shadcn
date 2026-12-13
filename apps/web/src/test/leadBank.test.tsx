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
    if (url === "/lead-bank/assignment-owners") return response({ data: [{ id: "owner-1", label: "مسئول نمونه" }], meta: { page: 1, limit: 20, total: 1, totalPages: 1 } })
    if (url === "/lead-bank/assignment-teams") return response({ data: [{ id: "team-1", label: "تیم یک" }, { id: "team-2", label: "تیم دو" }], meta: { page: 1, limit: 20, total: 2, totalPages: 1 } })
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
it("requires both a name and a valid national ID for a new lead", async () => {
  mount()
  await userEvent.click(screen.getByRole("button", { name: "سرنخ جدید" }))
  const id = screen.getByLabelText("شناسه ملی (الزامی)")
  expect(id).toBeRequired()
  const save = screen.getByRole("button", { name: "ذخیره" })
  expect(save).toBeDisabled()
  await userEvent.type(screen.getByLabelText("نام شرکت"), "شرکت جدید")
  await userEvent.selectOptions(await screen.findByLabelText("صنعت", { selector: "select" }), "industry-1")
  expect(save).toBeDisabled()
  await userEvent.type(id, "123")
  expect(save).toBeDisabled()
  await userEvent.clear(id)
  await userEvent.type(id, "۰۱۰۱۲۳۴۵۶۷۸")
  expect(save).toBeEnabled()
  await userEvent.click(save)
  await waitFor(() => expect(api.post).toHaveBeenCalledWith("/lead-bank", { legalName: "شرکت جدید", nationalId: "01012345678", industryId: "industry-1" }))
})
it("requires successful lookup and an owner before transfer; sends the revision", async () => {
  mount()
  await userEvent.click(await screen.findByRole("button", { name: "انتقال به پایپلاین" }))
  const submit = screen.getByRole("button", { name: "تأیید و انتقال" })
  expect(submit).toBeDisabled()
  expect(screen.getByLabelText("شناسه ملی الزامی")).toHaveValue("01012345678")
  await userEvent.selectOptions(screen.getByLabelText("دامنه واگذاری"), "ORGANIZATION")
  await userEvent.click(screen.getByRole("button", { name: "انتخاب مسئول" }))
  await userEvent.click(await screen.findByRole("button", { name: "مسئول نمونه" }))
  expect(submit).toBeDisabled()
  await userEvent.click(screen.getByRole("button", { name: "استعلام شناسه ملی" }))
  expect(await screen.findByRole("button", { name: "تأیید جایگزینی نام" })).toBeInTheDocument()
  expect(submit).toBeDisabled()
  await userEvent.click(screen.getByRole("button", { name: "تأیید جایگزینی نام" }))
  expect(submit).toBeEnabled()
  await userEvent.click(submit)
  await waitFor(() => expect(api.post).toHaveBeenCalledWith("/lead-bank/lead-1/convert", { nationalId: "01012345678", ownerId: "owner-1", industryId: "industry-1", expectedRevision: 3, assignmentScope: "ORGANIZATION", acceptedRegistryLegalName: "نام ثبتی شرکت" }))
})
it("invalidates a previous registry preview when the national ID changes", async () => {
  mount()
  await userEvent.click(await screen.findByRole("button", { name: "انتقال به پایپلاین" }))
  await userEvent.selectOptions(screen.getByLabelText("دامنه واگذاری"), "SELF")
  await userEvent.click(screen.getByRole("button", { name: "استعلام شناسه ملی" }))
  await screen.findByRole("button", { name: "تأیید جایگزینی نام" })
  await userEvent.click(screen.getByRole("button", { name: "تأیید جایگزینی نام" }))
  await userEvent.type(screen.getByLabelText("شناسه ملی الزامی"), "9")
  expect(screen.getByRole("button", { name: "تأیید و انتقال" })).toBeDisabled()
  expect(screen.queryByText("نام ثبتی شرکت")).not.toBeInTheDocument()
})
it("cancels the lookup without saving a name or converting when replacement is rejected", async () => {
  mount()
  await userEvent.click(await screen.findByRole("button", { name: "انتقال به پایپلاین" }))
  await userEvent.click(screen.getByRole("button", { name: "استعلام شناسه ملی" }))
  await screen.findByRole("button", { name: "تأیید جایگزینی نام" })
  await userEvent.click(screen.getByRole("button", { name: "لغو استعلام" }))
  expect(screen.getByRole("button", { name: "تأیید و انتقال" })).toBeDisabled()
  expect(screen.queryByText("نام ثبتی شرکت")).not.toBeInTheDocument()
  expect(api.patch).not.toHaveBeenCalled()
  expect(vi.mocked(api.post).mock.calls.filter(([url]) => String(url).endsWith("/convert"))).toHaveLength(0)
})
it("asks for confirmation before deleting and includes the revision", async () => {
  vi.mocked(api.delete).mockResolvedValue(response({ deleted: true }))
  mount()
  await userEvent.click(await screen.findByLabelText(`حذف ${row.legalName}`))
  expect(api.delete).not.toHaveBeenCalled()
  await userEvent.click(screen.getByRole("button", { name: /^حذف سرنخ$/ }))
  await waitFor(() => expect(api.delete).toHaveBeenCalledWith("/lead-bank/lead-1", { data: { expectedRevision: 3 } }))
})
it("filters responsible users by team and clears the previous user when team or scope changes", async () => {
  mount()
  await userEvent.click(await screen.findByRole("button", { name: "انتقال به پایپلاین" }))
  await userEvent.selectOptions(screen.getByLabelText("دامنه واگذاری"), "TEAM")
  expect(screen.getByRole("button", { name: "انتخاب مسئول" })).toBeDisabled()
  await userEvent.click(screen.getByRole("button", { name: "انتخاب تیم" }))
  await userEvent.click(await screen.findByRole("button", { name: "تیم یک" }))
  await userEvent.click(screen.getByRole("button", { name: "انتخاب مسئول" }))
  await userEvent.click(await screen.findByRole("button", { name: "مسئول نمونه" }))
  expect(api.get).toHaveBeenCalledWith("/lead-bank/assignment-owners", expect.objectContaining({ params: expect.objectContaining({ teamId: "team-1", page: 1 }) }))
  await userEvent.click(screen.getByRole("button", { name: "تیم یک" }))
  await userEvent.click(await screen.findByRole("button", { name: "تیم دو" }))
  expect(screen.getByRole("button", { name: "انتخاب مسئول" })).toBeInTheDocument()
  await waitFor(() => expect(api.get).toHaveBeenCalledWith("/lead-bank/assignment-owners", expect.objectContaining({ params: expect.objectContaining({ teamId: "team-2" }) })))
  await userEvent.selectOptions(screen.getByLabelText("دامنه واگذاری"), "ORGANIZATION")
  expect(screen.queryByRole("button", { name: "تیم دو" })).not.toBeInTheDocument()
  expect(screen.getByRole("button", { name: "انتخاب مسئول" })).toBeInTheDocument()
})
it("assigns to the acting user by default without fetching the organization user list", async () => {
  mount()
  await userEvent.click(await screen.findByRole("button", { name: "انتقال به پایپلاین" }))
  expect(screen.getByLabelText("دامنه واگذاری")).toHaveValue("SELF")
  expect(vi.mocked(api.get).mock.calls.filter(([url]) => url === "/lead-bank/assignment-owners")).toHaveLength(0)
  await userEvent.click(screen.getByRole("button", { name: "استعلام شناسه ملی" }))
  await userEvent.click(await screen.findByRole("button", { name: "تأیید جایگزینی نام" }))
  await userEvent.click(screen.getByRole("button", { name: "تأیید و انتقال" }))
  await waitFor(() => expect(api.post).toHaveBeenCalledWith("/lead-bank/lead-1/convert", expect.objectContaining({ ownerId: user.id, assignmentScope: "SELF" })))
})

it("opens the existing company without offering conversion or editing", async () => {
  vi.mocked(api.get).mockImplementation(async url => response(url === "/lead-bank"
    ? { data: [{ ...row, sourceCompanyId: "company-1" }], meta: { page: 1, limit: 20, total: 1, totalPages: 1 } }
    : []))
  mount(["library:lead-bank:view", "library:lead-bank:manage", "library:lead-bank:convert", "company:view"])
  expect(await screen.findByRole("link", { name: "مشاهده شرکت" })).toHaveAttribute("href", "/companies/company-1")
  expect(screen.queryByText("انتقال به پایپلاین")).not.toBeInTheDocument()
  expect(screen.queryByLabelText(`ویرایش ${row.legalName}`)).not.toBeInTheDocument()
})
