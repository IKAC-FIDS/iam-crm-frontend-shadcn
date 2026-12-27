import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import {
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import type { ReactNode } from "react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import type { CollaborationMember } from "../types/collaboration.types"
import { CollaborationMembersPanel } from "./CollaborationMembersPanel"

const mocks = vi.hoisted(() => ({
  members: vi.fn(),
  addMembers: vi.fn(),
  updateMemberRole: vi.fn(),
  removeMember: vi.fn(),
  mentionOptions: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
}))

vi.mock("../hooks/useCollaboration", () => ({
  useCollaborationMembers: (...args: unknown[]) => mocks.members(...args),
  useCollaborationMutations: () => ({
    addMembers: { mutateAsync: mocks.addMembers },
    updateMemberRole: { mutateAsync: mocks.updateMemberRole },
    removeMember: { mutateAsync: mocks.removeMember },
  }),
}))

vi.mock("@/features/conversations/api/conversations.api", () => ({
  getConversationMentionOptions: (...args: unknown[]) =>
    mocks.mentionOptions(...args),
}))

vi.mock("sonner", () => ({
  toast: { success: mocks.success, error: mocks.error },
}))

function member(
  userId: string,
  fullName: string,
  overrides: Partial<CollaborationMember> = {}
): CollaborationMember {
  return {
    channelId: "channel-1",
    userId,
    role: "MEMBER",
    joinedAt: "2026-12-01T08:00:00.000Z",
    presence: "ONLINE",
    user: {
      id: userId,
      fullName,
      email: `${userId}@example.test`,
      lastSeenAt: "2026-12-20T10:00:00.000Z",
    },
    ...overrides,
  }
}

const membersFixture = (): CollaborationMember[] => [
  member("user-member-offline", "عضو آفلاین", {
    presence: "OFFLINE",
    user: {
      id: "user-member-offline",
      fullName: "عضو آفلاین",
      email: "offline@example.test",
      lastSeenAt: "2026-12-20T10:00:00.000Z",
    },
  }),
  member("user-admin", "مدیر آنلاین", { role: "ADMIN" }),
  member("user-owner", "مالک آفلاین", {
    role: "OWNER",
    presence: "OFFLINE",
  }),
  member("user-self", "عضو آنلاین"),
]

function renderPanel(
  overrides: Partial<Parameters<typeof CollaborationMembersPanel>[0]> = {}
) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  )
  return render(
    <CollaborationMembersPanel
      channelId="channel-1"
      canManage
      currentUserId="user-self"
      {...overrides}
    />,
    { wrapper }
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  mocks.addMembers.mockResolvedValue({
    channelId: "channel-1",
    addedUserIds: ["user-new", "user-new-2"],
    skippedUserIds: [],
  })
  mocks.updateMemberRole.mockResolvedValue({})
  mocks.removeMember.mockResolvedValue({})
  mocks.mentionOptions.mockResolvedValue([
    { id: "user-self", fullName: "عضو آنلاین", email: "self@example.test" },
    { id: "user-new", fullName: "کاربر جدید", email: "new@example.test" },
    { id: "user-new-2", fullName: "کاربر دوم", email: "new2@example.test" },
  ])
  mocks.members.mockReturnValue({
    data: { data: membersFixture() },
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  })
})

describe("CollaborationMembersPanel", () => {
  it("counts online members and sorts online, role, then name", () => {
    const { container } = renderPanel()
    expect(screen.getByText(/۴ عضو · ۲ آنلاین/)).toBeInTheDocument()

    const text = container.textContent ?? ""
    const order = [
      "مدیر آنلاین",
      "عضو آنلاین",
      "مالک آفلاین",
      "عضو آفلاین",
    ].map((name) => text.indexOf(name))
    expect(order.every((index) => index >= 0)).toBe(true)
    expect([...order].sort((left, right) => left - right)).toEqual(order)
    expect(screen.getByText("شما")).toBeInTheDocument()
    expect(screen.getByText("مالک")).toBeInTheDocument()
    expect(screen.getByText("مدیر")).toBeInTheDocument()
    expect(screen.getAllByText(/آخرین بازدید:/)).toHaveLength(2)
  })

  it("filters members on the client and shows an empty search state", async () => {
    const user = userEvent.setup()
    renderPanel()
    const search = screen.getByLabelText("جست‌وجوی اعضا")
    await user.type(search, "مدیر")
    expect(screen.getByText("مدیر آنلاین")).toBeInTheDocument()
    expect(screen.queryByText("عضو آفلاین")).not.toBeInTheDocument()

    await user.clear(search)
    await user.type(search, "ناموجود")
    expect(screen.getByText("عضوی با این مشخصات پیدا نشد.")).toBeInTheDocument()
  })

  it("removes a member through the row menu, confirmation dialog and toast", async () => {
    const user = userEvent.setup()
    renderPanel()

    await user.click(
      screen.getByRole("button", { name: "عملیات عضو مدیر آنلاین" })
    )
    await user.click(await screen.findByRole("menuitem", { name: "حذف عضو" }))

    const dialog = await screen.findByRole("dialog", {
      name: "حذف مدیر آنلاین از کانال؟",
    })
    await user.click(within(dialog).getByRole("button", { name: "حذف عضو" }))

    await waitFor(() =>
      expect(mocks.removeMember).toHaveBeenCalledWith({
        channelId: "channel-1",
        userId: "user-admin",
      })
    )
    expect(mocks.success).toHaveBeenCalledWith("عضو از کانال حذف شد.")
  })

  it("does not offer removing an OWNER", async () => {
    const user = userEvent.setup()
    renderPanel()
    await user.click(
      screen.getByRole("button", { name: "عملیات عضو مالک آفلاین" })
    )
    expect(
      await screen.findByRole("menuitem", { name: "تبدیل به مدیر" })
    ).toBeInTheDocument()
    expect(
      screen.queryByRole("menuitem", { name: "حذف عضو" })
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole("menuitem", { name: "انتقال مالکیت" })
    ).not.toBeInTheDocument()
  })

  it("changes a member role and reports the last-owner error toast", async () => {
    const user = userEvent.setup()
    mocks.updateMemberRole.mockRejectedValueOnce(
      new Error("نقش آخرین مالک قابل تغییر نیست.")
    )
    renderPanel()
    await user.click(
      screen.getByRole("button", { name: "عملیات عضو مالک آفلاین" })
    )
    await user.click(
      await screen.findByRole("menuitem", { name: "تبدیل به مدیر" })
    )
    await waitFor(() =>
      expect(mocks.updateMemberRole).toHaveBeenCalledWith({
        channelId: "channel-1",
        userId: "user-owner",
        role: "ADMIN",
      })
    )
    expect(mocks.error).toHaveBeenCalledWith(
      "نقش آخرین مالک قابل تغییر نیست."
    )
  })

  it("loads add-member options after opening and bulk-adds selected candidates in one request", async () => {
    const user = userEvent.setup()
    renderPanel()
    expect(mocks.mentionOptions).not.toHaveBeenCalled()

    await user.click(screen.getByRole("button", { name: "افزودن عضو" }))
    const first = await screen.findByRole("checkbox", {
      name: "انتخاب کاربر جدید",
    })
    const second = screen.getByRole("checkbox", {
      name: "انتخاب کاربر دوم",
    })
    expect(mocks.mentionOptions).toHaveBeenCalled()
    expect(
      screen.queryByRole("checkbox", { name: "انتخاب عضو آنلاین" })
    ).not.toBeInTheDocument()

    await user.click(first)
    await user.click(second)
    await user.click(
      screen.getByRole("button", { name: /افزودن ۲ عضو انتخاب‌شده/ })
    )

    await waitFor(() =>
      expect(mocks.addMembers).toHaveBeenCalledWith({
        channelId: "channel-1",
        userIds: ["user-new", "user-new-2"],
      })
    )
    expect(mocks.addMembers).toHaveBeenCalledTimes(1)
    expect(mocks.success).toHaveBeenCalledWith("۲ عضو به کانال اضافه شد.")
  })

  it("hides management controls when the user cannot manage members", () => {
    renderPanel({ canManage: false })
    expect(
      screen.queryByRole("button", { name: "افزودن عضو" })
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole("button", { name: "عملیات عضو مدیر آنلاین" })
    ).not.toBeInTheDocument()
  })
})
