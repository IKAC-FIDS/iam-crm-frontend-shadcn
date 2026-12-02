import { beforeEach, describe, expect, it, vi } from "vitest"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { MemoryRouter, Route, Routes } from "react-router-dom"
import { PortalResetPasswordPage } from "./PortalResetPasswordPage"
import { resetPortalPassword } from "./portalAuth.api"

vi.mock("./portalAuth.api", () => ({ resetPortalPassword: vi.fn() }))
function setup() {
  render(<MemoryRouter initialEntries={["/portal/reset-password/recovery-token"]}><Routes><Route path="/portal/reset-password/:token" element={<PortalResetPasswordPage />} /></Routes></MemoryRouter>)
  return userEvent.setup()
}
describe("portal password recovery form", () => {
  beforeEach(() => vi.resetAllMocks())
  it("blocks mismatched passwords", async () => {
    const user = setup()
    await user.type(screen.getByLabelText("رمز عبور جدید"), "newpassword123")
    await user.type(screen.getByLabelText("تکرار رمز عبور"), "otherpassword123")
    await user.click(screen.getByRole("button", { name: "ثبت رمز جدید" }))
    expect(await screen.findByRole("alert")).toHaveTextContent("یکسان نیستند")
    expect(resetPortalPassword).not.toHaveBeenCalled()
  })
  it("resets the password and offers login without automatically authenticating", async () => {
    vi.mocked(resetPortalPassword).mockResolvedValue(undefined)
    const user = setup()
    await user.type(screen.getByLabelText("رمز عبور جدید"), "newpassword123")
    await user.type(screen.getByLabelText("تکرار رمز عبور"), "newpassword123")
    await user.click(screen.getByRole("button", { name: "ثبت رمز جدید" }))
    expect(resetPortalPassword).toHaveBeenCalledWith("recovery-token", "newpassword123")
    expect(await screen.findByRole("status")).toHaveTextContent("رمز عبور تغییر کرد")
    expect(screen.getByRole("link", { name: "ورود به پرتال" })).toHaveAttribute("href", "/portal/login")
  })
})
