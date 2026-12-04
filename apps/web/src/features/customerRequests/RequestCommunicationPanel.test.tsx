import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { cleanup, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"
import { RequestCommunicationPanel } from "./RequestCommunicationPanel"

const mocks = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), delete: vi.fn() }))
vi.mock("@/lib/api", () => ({ api: mocks }))
vi.mock("@/features/portalAuth/portalAuth.api", () => ({ portalApi: mocks }))
vi.mock("@/features/portalAuth/portalAuth.store", () => ({ usePortalQueryScope: () => "portal-scope" }))
vi.mock("@/lib/queryScope", () => ({ useQueryScope: () => "internal-scope" }))
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }))
afterEach(() => { cleanup(); vi.clearAllMocks() })

describe("request communication layout", () => {
  it("keeps the composer above history and retains draft while switching history tabs", async () => {
    mocks.get.mockImplementation(async (url: string) => ({ data: { success: true, data: url.endsWith("/timeline") ? { data: [], meta: { hasNext: false } } : {
      data: [{ id: "m1", position: "1", body: "پیام قبلی", authorName: "پشتیبانی", principalType: "INTERNAL", visibility: "CUSTOMER_VISIBLE", kind: "MESSAGE", createdAt: "2026-12-05T00:00:00Z", files: Array.from({ length: 5 }, (_, i) => ({ id: `f${i}`, name: `file${i}.txt`, mimeType: "text/plain", sizeBytes: 10 })) }],
      meta: { totalPages: 1 }, revision: 1, unreadCount: 0, allowedActions: { reply: true },
    } } }))
    const user = userEvent.setup()
    render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><RequestCommunicationPanel requestId="r1" internal /></QueryClientProvider>)
    const input = await screen.findByRole("textbox", { name: "متن پیام" })
    const composer = screen.getByRole("region", { name: "ارسال پیام جدید" })
    const history = screen.getByRole("region", { name: "سوابق ارتباطات" })
    expect(composer.compareDocumentPosition(history) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(screen.getByLabelText("پیوست‌های این پیام (حداکثر ۵ فایل برای هر پیام)")).not.toBeDisabled()
    await user.type(input, "پیش‌نویس جدید")
    await user.click(screen.getByRole("button", { name: "پیوست‌های ارسال‌شده" }))
    expect(input).toBeVisible()
    expect(input).toHaveValue("پیش‌نویس جدید")
    await user.click(screen.getByRole("button", { name: "تاریخچه" }))
    expect(input).toBeVisible()
    expect(input).toHaveValue("پیش‌نویس جدید")
  })
})
