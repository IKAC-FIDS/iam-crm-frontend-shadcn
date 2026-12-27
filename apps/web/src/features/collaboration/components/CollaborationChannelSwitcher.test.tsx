import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import type { CollaborationTopic } from "../types/collaboration.types"
import { CollaborationChannelSwitcher } from "./CollaborationChannelSwitcher"

const topics: CollaborationTopic[] = [
  {
    id: "topic-1",
    name: "مناقصه تجهیزات تصویربرداری و اتاق سرور بیمارستان آتیه",
    description: null,
    category: "TENDER",
    unreadCount: 1,
    channels: [
      {
        id: "channel-1",
        topicId: "topic-1",
        name: "فنی و اسناد",
        description: null,
        visibility: "PRIVATE",
        isMember: true,
        memberCount: 13,
        unreadCount: 3,
        currentUserRole: "MEMBER",
        lastMessage: null,
      },
      {
        id: "channel-2",
        topicId: "topic-1",
        name: "کانال با نام بسیار طولانی برای بررسی عدم سرریز افقی در پاپ‌اور تغییر کانال",
        description: null,
        visibility: "PUBLIC",
        isMember: true,
        memberCount: 4,
        unreadCount: 0,
        currentUserRole: "MEMBER",
        lastMessage: null,
      },
    ],
  },
]

describe("CollaborationChannelSwitcher", () => {
  it("opens a readable RTL popover without horizontal overflow and selects a channel", async () => {
    const user = userEvent.setup()
    const onSelectChannel = vi.fn()
    const onBackToOverview = vi.fn()
    render(
      <CollaborationChannelSwitcher
        topics={topics}
        selectedChannelId="channel-1"
        onSelectChannel={onSelectChannel}
        onBackToOverview={onBackToOverview}
      />
    )

    await user.click(screen.getByRole("button", { name: /تغییر کانال/ }))
    const popover = document.querySelector(
      '[data-slot="popover-content"]'
    ) as HTMLElement | null
    expect(popover).not.toBeNull()
    expect(popover).toHaveAttribute("dir", "rtl")
    expect(popover).toHaveClass("w-80")
    expect(popover).toHaveClass("max-w-[calc(100vw-1rem)]")
    expect(popover).toHaveClass("overflow-x-hidden")
    expect(
      screen.getByLabelText("جست‌وجوی کانال برای تغییر")
    ).toHaveAttribute("placeholder", "جست‌وجوی کانال...")
    expect(
      screen.getByRole("button", { name: /فنی و اسناد/ })
    ).toBeInTheDocument()

    const longChannel = screen.getByRole("button", {
      name: /کانال با نام بسیار طولانی/,
    })
    expect(longChannel).toHaveAttribute(
      "title",
      "کانال با نام بسیار طولانی برای بررسی عدم سرریز افقی در پاپ‌اور تغییر کانال"
    )

    await user.click(screen.getByRole("button", { name: /فنی و اسناد/ }))
    expect(onSelectChannel).toHaveBeenCalledWith(
      expect.objectContaining({ id: "channel-1" }),
      expect.objectContaining({ id: "topic-1" })
    )
    expect(
      document.querySelector('[data-slot="popover-content"]')
    ).not.toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: /تغییر کانال/ }))
    await user.click(
      screen.getByRole("button", { name: /همه کانال‌ها · مرکز همکاری/ })
    )
    expect(onBackToOverview).toHaveBeenCalledTimes(1)
  })
})
