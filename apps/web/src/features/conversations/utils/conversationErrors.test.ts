import { describe, expect, it } from "vitest"

import { httpError } from "@/test/fixtures"
import {
  getConversationErrorMessage,
  isForbiddenConversationError,
} from "./conversationErrors"

describe("conversation error helpers", () => {
  it("prefers the backend Persian message for 403 errors", () => {
    const error = httpError(403, {
      error: { message: "فقط نویسنده پیام می‌تواند آن را ویرایش کند." },
    })
    expect(isForbiddenConversationError(error)).toBe(true)
    expect(
      getConversationErrorMessage(error, "پیام عمومی")
    ).toBe("فقط نویسنده پیام می‌تواند آن را ویرایش کند.")
  })

  it("supports top-level message arrays and falls back safely", () => {
    const error = httpError(403, { message: ["اجازه دسترسی نیست"] })
    expect(getConversationErrorMessage(error, "پیام عمومی")).toBe(
      "اجازه دسترسی نیست"
    )
    expect(
      getConversationErrorMessage(new Error("network"), "پیام عمومی")
    ).toBe("پیام عمومی")
    expect(isForbiddenConversationError(new Error("network"))).toBe(false)
  })
})
