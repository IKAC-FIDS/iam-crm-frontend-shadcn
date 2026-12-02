import { AxiosError, type AxiosResponse } from "axios"
import { describe, expect, it } from "vitest"
import { getPortalAuthErrorMessage } from "./portalAuthError"

function unauthorized(data: unknown) {
  return new AxiosError("Unauthorized", "ERR_BAD_REQUEST", undefined, undefined, { status: 401, data } as AxiosResponse)
}

describe("public portal authentication errors", () => {
  it.each(["دعوت‌نامه نامعتبر یا منقضی است", "تأیید هویت ناموفق بود", "ایمیل یا رمز عبور نادرست است"])("preserves the server's authentication message: %s", (message) => {
    expect(getPortalAuthErrorMessage(unauthorized({ success: false, error: { code: "UNAUTHORIZED", message } }), "خطای ورود")).toBe(message)
  })
  it("supports unwrapped errors", () => {
    expect(getPortalAuthErrorMessage(unauthorized({ message: "دعوت‌نامه نامعتبر یا منقضی است" }), "خطا")).toBe("دعوت‌نامه نامعتبر یا منقضی است")
  })
  it("does not report a missing session for a generic public auth failure", () => {
    expect(getPortalAuthErrorMessage(unauthorized({ message: "Unauthorized" }), "فعال‌سازی حساب انجام نشد")).toBe("فعال‌سازی حساب انجام نشد")
  })
})
