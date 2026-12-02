import { beforeEach, describe, expect, it, vi } from "vitest"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { MemoryRouter, Route, Routes } from "react-router-dom"
import { PortalLoginPage } from "./PortalLoginPage"
import { loginPortal } from "./portalAuth.api"

vi.mock("./portalAuth.api", () => ({ loginPortal: vi.fn() }))

function setup() {
  render(<MemoryRouter initialEntries={["/portal/login"]}><Routes>
    <Route path="/portal/login" element={<PortalLoginPage />} />
    <Route path="/portal/home" element={<p>portal home</p>} />
    <Route path="/portal/select-company" element={<p>select company</p>} />
  </Routes></MemoryRouter>)
  return userEvent.setup()
}

describe("portal login submission", () => {
  beforeEach(() => vi.resetAllMocks())

  it("toggles password visibility without submitting the form", async () => {
    const user = setup()
    const password = screen.getByLabelText("رمز عبور")
    expect(password).toHaveAttribute("type", "password")
    await user.click(screen.getByRole("button", { name: "نمایش رمز عبور" }))
    expect(password).toHaveAttribute("type", "text")
    await user.click(screen.getByRole("button", { name: "پنهان کردن رمز عبور" }))
    expect(password).toHaveAttribute("type", "password")
    expect(loginPortal).not.toHaveBeenCalled()
  })

  it("submits credentials on button click and navigates to the portal", async () => {
    vi.mocked(loginPortal).mockResolvedValue({} as Awaited<ReturnType<typeof loginPortal>>)
    const user = setup()
    await user.type(screen.getByLabelText("ایمیل"), "customer@example.com")
    await user.type(screen.getByLabelText("رمز عبور"), "password123")
    await user.click(screen.getByRole("button", { name: "ورود به پرتال" }))
    expect(loginPortal).toHaveBeenCalledWith("customer@example.com", "password123")
    expect(await screen.findByText("portal home")).toBeInTheDocument()
  })

  it("shows a login error rather than silently failing", async () => {
    vi.mocked(loginPortal).mockRejectedValue(new Error("Login failed"))
    const user = setup()
    await user.type(screen.getByLabelText("ایمیل"), "customer@example.com")
    await user.type(screen.getByLabelText("رمز عبور"), "password123")
    await user.click(screen.getByRole("button", { name: "ورود به پرتال" }))
    expect(await screen.findByRole("alert")).toBeVisible()
    expect(screen.getByRole("button", { name: "ورود به پرتال" })).toBeEnabled()
  })
})
