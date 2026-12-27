import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import type { CollaborationAttentionResponse } from "../types/collaboration.types"
import { CollaborationAttentionPanel } from "./CollaborationAttentionPanel"

const data: CollaborationAttentionResponse = {
  generatedAt: "2026-12-27T10:00:00.000Z",
  totals: { total: 2, unansweredQuestions: 1, unreadChannels: 1 },
  items: [
    {
      id: "question:q1",
      kind: "UNANSWERED_QUESTION",
      messageId: "q1",
      channelId: "channel-1",
      channelName: "کانال پرسش",
      topicId: "topic-1",
      topicName: "موضوع اول",
      category: "TENDER",
      visibility: "PUBLIC",
      excerpt: "متن پرسش بی‌پاسخ",
      author: { id: "user-1", fullName: "سارا" },
      createdAt: "2026-12-27T09:00:00.000Z",
      waitingMinutes: 30,
      unreadCount: 0,
      suggestedAction: "OPEN_CHANNEL",
    },
    {
      id: "channel:channel-2",
      kind: "UNREAD_CHANNEL",
      channelId: "channel-2",
      channelName: "کانال نخوانده",
      topicId: "topic-2",
      topicName: "موضوع دوم",
      category: "INTERNAL",
      visibility: "PRIVATE",
      unreadCount: 4,
      lastMessage: {
        id: "m2",
        preview: "پیام نخوانده",
        createdAt: "2026-12-27T09:30:00.000Z",
        type: "COMMENT",
        senderType: "USER",
        author: { id: "user-2", fullName: "مریم" },
      },
      createdAt: "2026-12-27T09:30:00.000Z",
      waitingMinutes: 20,
      suggestedAction: "OPEN_CHANNEL",
    },
  ],
}

describe("CollaborationAttentionPanel", () => {
  it("shows totals, quick look and filters items by kind", async () => {
    const user = userEvent.setup()
    const onOpenItem = vi.fn()
    render(
      <CollaborationAttentionPanel
        data={data}
        onRetry={vi.fn()}
        onOpenItem={onOpenItem}
      />
    )

    expect(screen.getByText("نگاه سریع")).toBeInTheDocument()
    expect(
      screen.getByRole("tab", { name: /پرسش‌های بی‌پاسخ/ })
    ).toHaveTextContent("۱")
    expect(
      screen.getByRole("tab", { name: /کانال‌های خوانده‌نشده/ })
    ).toHaveTextContent("۱")

    await user.click(
      screen.getByRole("tab", { name: /کانال‌های خوانده‌نشده/ })
    )
    expect(screen.getByText("پیام نخوانده")).toBeInTheDocument()
    expect(
      screen.queryByRole("button", { name: /کانال پرسش/ })
    ).not.toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: /کانال نخوانده/ }))
    expect(onOpenItem).toHaveBeenCalledWith(data.items[1])

    await user.click(
      screen.getByRole("tab", { name: /پرسش‌های بی‌پاسخ/ })
    )
    expect(
      screen.getAllByText("متن پرسش بی‌پاسخ").length
    ).toBeGreaterThan(0)
    expect(
      screen.queryByRole("button", { name: /کانال نخوانده/ })
    ).not.toBeInTheDocument()
  })

  it("renders an error state with retry", async () => {
    const user = userEvent.setup()
    const onRetry = vi.fn()
    render(
      <CollaborationAttentionPanel
        isError
        onRetry={onRetry}
        onOpenItem={vi.fn()}
      />
    )
    await user.click(screen.getByRole("button", { name: /تلاش دوباره/ }))
    expect(onRetry).toHaveBeenCalledTimes(1)
  })
})
