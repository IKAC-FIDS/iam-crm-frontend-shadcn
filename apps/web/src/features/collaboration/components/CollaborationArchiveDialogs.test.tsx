import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import type { CollaborationChannel } from "../types/collaboration.types"
import {
  ArchivedChannelsDialog,
  ChannelArchiveConfirmDialog,
} from "./CollaborationArchiveDialogs"

const mocks = vi.hoisted(() => ({
  archived: vi.fn(),
  summary: vi.fn(),
  restoreChannel: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
}))

vi.mock("../hooks/useCollaboration", () => ({
  useCollaborationArchived: (...args: unknown[]) => mocks.archived(...args),
  useCollaborationChannelSummary: (...args: unknown[]) =>
    mocks.summary(...args),
  useCollaborationMutations: () => ({
    restoreChannel: { mutateAsync: mocks.restoreChannel },
  }),
}))

vi.mock("sonner", () => ({
  toast: { success: mocks.success, error: mocks.error },
}))

const channel: CollaborationChannel = {
  id: "channel-1",
  topicId: "topic-1",
  name: "کانال نمونه",
  description: "توضیح کوتاه",
  visibility: "PRIVATE",
  currentUserRole: "MEMBER",
  isMember: true,
  memberCount: 4,
  unreadCount: 3,
  lastMessage: null,
}

beforeEach(() => {
  vi.clearAllMocks()
  mocks.archived.mockReturnValue({
    data: [
      {
        id: "archived-1",
        name: "کانال بایگانی‌شده",
        description: "توضیح",
        visibility: "PUBLIC",
        archivedAt: "2026-12-20T09:00:00.000Z",
        topic: { id: "topic-1", name: "موضوع نمونه", category: "TENDER" },
      },
    ],
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  })
  mocks.summary.mockReturnValue({
    data: {
      channelId: "channel-1",
      generatedAt: "2026-12-27T10:00:00.000Z",
      memberCount: 4,
      onlineCount: 2,
      awayCount: 1,
      membersPreview: [],
      messageCount: 12,
      unreadCount: 3,
      openQuestionCount: 2,
      artifactCounts: { total: 7, image: 2, document: 3, link: 2 },
    },
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  })
  mocks.restoreChannel.mockResolvedValue({})
})

describe("Collaboration archive dialogs", () => {
  it("shows channel summary statistics in the archive confirmation dialog", async () => {
    const user = userEvent.setup()
    const onConfirm = vi.fn()
    const onClose = vi.fn()
    render(
      <ChannelArchiveConfirmDialog
        channel={channel}
        pending={false}
        onClose={onClose}
        onConfirm={onConfirm}
      />
    )
    const dialog = await screen.findByRole("dialog", {
      name: "بایگانی کانال «کانال نمونه»؟",
    })
    expect(dialog).toHaveTextContent("۱۲")
    expect(dialog).toHaveTextContent("۳")
    expect(dialog).toHaveTextContent("۷")
    expect(dialog).toHaveTextContent("۲")
    expect(screen.getByText("پیام‌ها")).toBeInTheDocument()
    expect(screen.getByText("خوانده‌نشده")).toBeInTheDocument()
    expect(screen.getByText("فایل‌ها و لینک‌ها")).toBeInTheDocument()
    expect(screen.getByText("پرسش بی‌پاسخ")).toBeInTheDocument()
    expect(mocks.summary).toHaveBeenCalledWith("channel-1", true)

    await user.click(screen.getByRole("button", { name: "بایگانی کانال" }))
    expect(onConfirm).toHaveBeenCalledTimes(1)
  })

  it("lists archived channels and restores one with a toast", async () => {
    const user = userEvent.setup()
    render(<ArchivedChannelsDialog open onClose={vi.fn()} />)
    expect(await screen.findByText("کانال بایگانی‌شده")).toBeInTheDocument()
    expect(screen.getByText(/موضوع نمونه/)).toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: /بازیابی/ }))
    await waitFor(() =>
      expect(mocks.restoreChannel).toHaveBeenCalledWith("archived-1")
    )
    expect(mocks.success).toHaveBeenCalledWith("کانال بازیابی شد.")
  })

  it("filters archived channels by the selected topic category", async () => {
    mocks.archived.mockReturnValue({
      data: [
        {
          id: "archived-tender",
          name: "کانال مناقصه",
          description: null,
          visibility: "PUBLIC",
          archivedAt: "2026-12-20T09:00:00.000Z",
          topic: { id: "topic-1", name: "موضوع مناقصه", category: "TENDER" },
        },
        {
          id: "archived-technical",
          name: "کانال فنی",
          description: null,
          visibility: "PUBLIC",
          archivedAt: "2026-12-21T09:00:00.000Z",
          topic: { id: "topic-2", name: "PQC", category: "TECHNICAL" },
        },
      ],
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    })
    render(
      <ArchivedChannelsDialog
        open
        category="TECHNICAL"
        onClose={vi.fn()}
      />
    )
    expect(await screen.findByText("کانال فنی")).toBeInTheDocument()
    expect(screen.queryByText("کانال مناقصه")).not.toBeInTheDocument()
    expect(screen.getByText(/تیم فنی/)).toBeInTheDocument()
  })

  it("shows an error toast when restore fails", async () => {
    const user = userEvent.setup()
    mocks.restoreChannel.mockRejectedValueOnce(new Error("failed"))
    render(<ArchivedChannelsDialog open onClose={vi.fn()} />)
    await screen.findByText("کانال بایگانی‌شده")
    await user.click(screen.getByRole("button", { name: /بازیابی/ }))
    await waitFor(() =>
      expect(mocks.error).toHaveBeenCalledWith("بازیابی کانال انجام نشد.")
    )
  })
})
