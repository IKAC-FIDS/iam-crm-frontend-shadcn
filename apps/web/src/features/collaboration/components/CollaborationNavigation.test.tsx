import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import type { CollaborationTopic } from "../types/collaboration.types"
import { CollaborationNavigation } from "./CollaborationNavigation"

const topics: CollaborationTopic[] = [
  {
    id: "topic-1",
    name: "مناقصه نمونه",
    description: null,
    category: "TENDER",
    unreadCount: 2,
    channels: [
      {
        id: "channel-1",
        topicId: "topic-1",
        name: "عمومی",
        description: null,
        visibility: "PUBLIC",
        isMember: true,
        unreadCount: 1,
        memberCount: 2,
        lastMessage: {
          id: "m1",
          preview: "آخرین پیام کانال",
          createdAt: "2026-12-20T09:00:00.000Z",
          type: "COMMENT",
          senderType: "USER",
          author: { id: "user-1", fullName: "سارا" },
        },
      },
      {
        id: "channel-2",
        topicId: "topic-1",
        name: "کانال جدیدتر",
        description: null,
        visibility: "PRIVATE",
        isMember: true,
        unreadCount: 0,
        memberCount: 4,
        lastMessage: {
          id: "m2",
          preview: "پاسخ دستیار",
          createdAt: "2026-12-25T09:00:00.000Z",
          type: "COMMENT",
          senderType: "ASSISTANT",
          author: null,
        },
      },
    ],
  },
]

const baseProps = {
  topics,
  category: "TENDER" as const,
  categoryStats: {
    TENDER: {
      topicCount: 2,
      channelCount: 4,
      unreadCount: 3,
      openQuestionCount: 1,
    },
    INTERNAL: {
      topicCount: 1,
      channelCount: 2,
      unreadCount: 0,
      openQuestionCount: 0,
    },
  },
  totalTopicCount: 3,
  selectedChannelId: "channel-1",
  canCreateChannel: true,
  canUpdateTopic: true,
  canDeleteTopic: true,
  canUpdateChannel: true,
  canDeleteChannel: true,
  onCategoryChange: vi.fn(),
  onSelectChannel: vi.fn(),
  onEditTopic: vi.fn(),
  onArchiveTopic: vi.fn().mockResolvedValue(undefined),
  onCreateChannel: vi.fn(),
  onEditChannel: vi.fn(),
  onArchiveChannel: vi.fn().mockResolvedValue(undefined),
}

describe("CollaborationNavigation", () => {
  it("renders tender/internal tabs, sorted channel previews and unread metadata", () => {
    render(<CollaborationNavigation {...baseProps} />)
    expect(screen.getByRole("tab", { name: "مناقصات" })).toHaveAttribute(
      "aria-selected",
      "true"
    )
    expect(screen.getByRole("tab", { name: "داخلی" })).toBeInTheDocument()
    expect(
      screen.getByRole("button", { name: /^مناقصه نمونه/ })
    ).toHaveAttribute("aria-expanded", "true")
    expect(screen.getByText("سارا:")).toBeInTheDocument()
    expect(screen.getByText("آخرین پیام کانال")).toBeInTheDocument()
    expect(screen.getByText("دستیار CRM:")).toBeInTheDocument()
    expect(screen.getByLabelText("1 پیام خوانده‌نشده")).toBeInTheDocument()
    expect(screen.getByText(/۴ عضو/)).toBeInTheDocument()

    const newer = screen.getByRole("button", { name: /کانال جدیدتر/ })
    const older = screen.getByRole("button", { name: /عمومی/ })
    expect(
      newer.compareDocumentPosition(older) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy()
  })

  it("supports client-side search and the search empty state", async () => {
    const user = userEvent.setup()
    render(<CollaborationNavigation {...baseProps} />)
    const search = screen.getByLabelText("جست‌وجو در موضوع‌ها و کانال‌ها")
    await user.type(search, "جدیدتر")
    expect(
      screen.getByRole("button", { name: /کانال جدیدتر/ })
    ).toBeInTheDocument()
    expect(
      screen.queryByRole("button", { name: /^عمومی/ })
    ).not.toBeInTheDocument()

    await user.clear(search)
    await user.type(search, "ناموجود")
    expect(
      screen.getByText("نتیجه‌ای برای جست‌وجو پیدا نشد")
    ).toBeInTheDocument()
    const clearButtons = screen.getAllByRole("button", {
      name: "پاک کردن جست‌وجو",
    })
    await user.click(clearButtons[clearButtons.length - 1])
    expect(
      screen.getByRole("button", { name: /کانال جدیدتر/ })
    ).toBeInTheDocument()
  })

  it("collapses topic actions into a menu and archives after confirmation", async () => {
    const user = userEvent.setup()
    const onArchiveTopic = vi.fn().mockResolvedValue(undefined)
    const onEditTopic = vi.fn()
    const onCreateChannel = vi.fn()
    render(
      <CollaborationNavigation
        {...baseProps}
        onArchiveTopic={onArchiveTopic}
        onEditTopic={onEditTopic}
        onCreateChannel={onCreateChannel}
      />
    )

    await user.click(screen.getAllByRole("button", { name: "عملیات بیشتر" })[0])
    expect(
      await screen.findByRole("menuitem", { name: "ویرایش موضوع" })
    ).toBeInTheDocument()
    expect(
      screen.getByRole("menuitem", { name: "ایجاد کانال" })
    ).toBeInTheDocument()
    await user.click(screen.getByRole("menuitem", { name: "بایگانی موضوع" }))

    await screen.findByRole("dialog", {
      name: "بایگانی موضوع؟",
    })
    expect(onArchiveTopic).not.toHaveBeenCalled()
    await user.click(
      screen.getByRole("button", { name: "بایگانی موضوع" })
    )
    await waitFor(() =>
      expect(onArchiveTopic).toHaveBeenCalledWith(
        expect.objectContaining({ id: "topic-1" })
      )
    )
  })

  it("supports keyboard navigation between category tabs", async () => {
    const user = userEvent.setup()
    const onCategoryChange = vi.fn()
    render(
      <CollaborationNavigation
        {...baseProps}
        onCategoryChange={onCategoryChange}
      />
    )
    screen.getByRole("tab", { name: "مناقصات" }).focus()
    await user.keyboard("{ArrowLeft}")
    expect(onCategoryChange).toHaveBeenCalledWith("INTERNAL")
  })

  it("shows category counts from the overview prop and a small create-channel shortcut", async () => {
    const user = userEvent.setup()
    const onCreateChannel = vi.fn()
    render(
      <CollaborationNavigation
        {...baseProps}
        onCreateChannel={onCreateChannel}
      />
    )
    expect(screen.getByRole("tab", { name: "مناقصات" })).toHaveTextContent(
      "۲ موضوع · ۴ کانال · ۱ پرسش"
    )
    expect(screen.getByRole("button", { name: /ایجاد کانال در مناقصه نمونه/ })).toBeInTheDocument()
    expect(screen.getAllByText(/۳ موضوع/).length).toBeGreaterThan(0)

    await user.click(
      screen.getByRole("button", { name: /ایجاد کانال در مناقصه نمونه/ })
    )
    expect(onCreateChannel).toHaveBeenCalledWith(
      expect.objectContaining({ id: "topic-1" })
    )
  })

  it("renders member previews, channel stats and the files shortcut from summaries", async () => {
    const user = userEvent.setup()
    const onOpenFiles = vi.fn()
    render(
      <CollaborationNavigation
        {...baseProps}
        onOpenFiles={onOpenFiles}
        channelSummaries={{
          "channel-1": {
            channelId: "channel-1",
            generatedAt: "2026-12-27T10:00:00.000Z",
            memberCount: 7,
            onlineCount: 2,
            awayCount: 0,
            membersPreview: [
              {
                userId: "u1",
                fullName: "سارا",
                avatarObjectKey: null,
                role: "OWNER",
                presence: "ONLINE",
              },
              {
                userId: "u2",
                fullName: "مریم",
                avatarObjectKey: null,
                role: "MEMBER",
                presence: "ONLINE",
              },
            ],
            messageCount: 12,
            unreadCount: 1,
            openQuestionCount: 1,
            artifactCounts: { total: 5, image: 2, document: 1, link: 2 },
          },
        }}
      />
    )

    expect(screen.getByText("۲ آنلاین")).toBeInTheDocument()
    expect(screen.getByText("۱۲ پیام")).toBeInTheDocument()
    expect(screen.getByText("۷ عضو")).toBeInTheDocument()
    const filesButton = screen.getByRole("button", {
      name: "فایل‌های کانال عمومی",
    })
    expect(filesButton).toHaveTextContent("۵")
    await user.click(filesButton)
    expect(onOpenFiles).toHaveBeenCalledWith(
      expect.objectContaining({ id: "channel-1" }),
      expect.objectContaining({ id: "topic-1" })
    )
  })

  it("opens channel actions without its own archive dialog", async () => {
    const user = userEvent.setup()
    const onArchiveChannel = vi.fn().mockResolvedValue(undefined)
    const onEditChannel = vi.fn()
    render(
      <CollaborationNavigation
        {...baseProps}
        onArchiveChannel={onArchiveChannel}
        onEditChannel={onEditChannel}
      />
    )
    const rowMenus = screen.getAllByRole("button", { name: "عملیات بیشتر" })
    expect(rowMenus).toHaveLength(3)
    await user.click(rowMenus[2])
    await user.click(
      await screen.findByRole("menuitem", { name: "بایگانی کانال" })
    )
    expect(onArchiveChannel).toHaveBeenCalledWith(
      expect.objectContaining({ id: "channel-1" })
    )
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
  })

  it("hides create, update and archive controls without the related permissions", () => {
    render(
      <CollaborationNavigation
        {...baseProps}
        canCreateChannel={false}
        canUpdateTopic={false}
        canDeleteTopic={false}
        canUpdateChannel={false}
        canDeleteChannel={false}
      />
    )
    expect(
      screen.queryByRole("button", { name: "عملیات بیشتر" })
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole("button", { name: "ایجاد کانال" })
    ).not.toBeInTheDocument()
    expect(screen.queryByLabelText("ویرایش موضوع")).not.toBeInTheDocument()
  })
})
