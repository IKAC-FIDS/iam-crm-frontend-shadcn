import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { EntityConversationPanel } from "./EntityConversationPanel"

const mocks = vi.hoisted(() => ({ send: vi.fn(), bot: vi.fn(), read: vi.fn(), edit: vi.fn(), remove: vi.fn(), status: vi.fn(), refetch: vi.fn(), data: undefined as unknown }))

vi.mock("@/store/authStore", () => ({ useAuthStore: (selector: (state: unknown) => unknown) => selector({ user: { id: "user-1", role: "REP" } }) }))
vi.mock("@tanstack/react-query", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@tanstack/react-query")>()
  return {
    ...actual,
    useQuery: () => ({ data: [{ id: "user-2", fullName: "همکار دوم", email: "second@example.test" }], isLoading: false, isFetching: false }),
  }
})
vi.mock("../hooks/useConversation", () => ({
  useConversation: () => ({ data: mocks.data, isLoading: false, isError: false, refetch: mocks.refetch }),
  useConversationMutations: () => ({
    send: { mutateAsync: mocks.send, isPending: false }, read: { mutate: mocks.read, isPending: false },
    bot: { mutateAsync: mocks.bot, isPending: false },
    edit: { mutateAsync: mocks.edit, isPending: false }, remove: { mutateAsync: mocks.remove, isPending: false },
    status: { mutate: mocks.status, isPending: false },
  }),
}))

describe("EntityConversationPanel", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.data = { thread: null, messages: [], unreadCount: 0, meta: { total: 0, page: 1, limit: 100, totalPages: 0, hasNext: false, hasPrevious: false } }
  })

  it("renders the operational empty state", () => {
    render(<EntityConversationPanel entityType="COMPANY" entityId="company-1" />)
    expect(screen.getByText("هنوز گفتگویی ثبت نشده است")).toBeInTheDocument()
  })

  it("renders a Persian question badge and parent-safe plain text", () => {
    mocks.data = { ...mocks.data as object, messages: [{ id: "m1", threadId: "t1", authorId: "user-2", author: { id: "user-2", fullName: "مدیر" }, type: "QUESTION", body: "چرا کار باز است؟", createdAt: "2026-09-17T08:00:00.000Z" }] }
    render(<EntityConversationPanel entityType="TASK" entityId="task-1" />)
    expect(screen.getByText("نیازمند پاسخ")).toBeInTheDocument()
    expect(screen.getByText("چرا کار باز است؟")).toBeInTheDocument()
  })

  it("blocks an empty message and sends a question", async () => {
    mocks.send.mockResolvedValue({})
    const user = userEvent.setup()
    render(<EntityConversationPanel entityType="ACTIVITY" entityId="activity-1" />)
    const send = screen.getByRole("button", { name: "ارسال" })
    expect(send).toBeDisabled()
    await user.click(screen.getByRole("button", { name: "پرسش" }))
    await user.type(screen.getByLabelText("متن پیام"), "نیاز به پیگیری دارد")
    await user.click(send)
    expect(mocks.send).toHaveBeenCalledWith({ body: "نیاز به پیگیری دارد", type: "QUESTION", parentMessageId: undefined, mentionedUserIds: [] })
  })

  it("adds selected mentions to the message payload", async () => {
    mocks.send.mockResolvedValue({})
    const user = userEvent.setup()
    render(<EntityConversationPanel entityType="TASK" entityId="task-1" />)
    await user.click(screen.getByRole("button", { name: "افزودن فرد به منشن‌های پیام" }))
    await user.click(screen.getByRole("button", { name: /همکار دوم/ }))
    expect(screen.getByText("همکار دوم")).toBeInTheDocument()
    await user.type(screen.getByLabelText("متن پیام"), "لطفاً بررسی کنید")
    await user.click(screen.getByRole("button", { name: "ارسال" }))
    expect(mocks.send).toHaveBeenCalledWith({ body: "لطفاً بررسی کنید", type: "COMMENT", parentMessageId: undefined, mentionedUserIds: ["user-2"] })
  })

  it("enters bot mode and submits through the collaboration bot endpoint", async () => {
    mocks.bot.mockResolvedValue({})
    const user = userEvent.setup()
    render(<EntityConversationPanel entityType="COLLABORATION_CHANNEL" entityId="channel-1" />)
    await user.type(screen.getByLabelText("متن پیام"), "/")
    await user.click(screen.getByRole("option", { name: /دستیار CRM/ }))
    expect(screen.getByText("دستیار CRM فعال است")).toBeInTheDocument()
    await user.type(screen.getByLabelText("متن پیام"), "گفتگو را خلاصه کن")
    await user.click(screen.getByRole("button", { name: "ارسال" }))
    expect(mocks.bot).toHaveBeenCalledWith(expect.objectContaining({
      body: "گفتگو را خلاصه کن",
      requestId: expect.any(String),
    }))
  })

  it("renders persisted assistant messages with the CRM identity", () => {
    mocks.data = { ...mocks.data as object, messages: [{ id: "ai-1", threadId: "t1", authorId: null, author: null, senderType: "ASSISTANT", type: "COMMENT", body: "جمع‌بندی گفتگو", createdAt: "2026-10-05T08:00:00.000Z", references: [], attachments: [] }] }
    render(<EntityConversationPanel entityType="COLLABORATION_CHANNEL" entityId="channel-1" />)
    expect(screen.getByText("دستیار CRM")).toBeInTheDocument()
    expect(screen.getByText("جمع‌بندی گفتگو")).toBeInTheDocument()
    expect(screen.getByText("AI")).toBeInTheDocument()
  })

  it("marks a channel read once per unread signature and re-marks on genuinely new unread", async () => {
    const message = (id: string, createdAt: string) => ({
      id,
      threadId: "t1",
      authorId: "user-2",
      author: { id: "user-2", fullName: "همکار" },
      senderType: "USER" as const,
      type: "COMMENT" as const,
      body: `پیام ${id}`,
      createdAt,
      references: [],
      attachments: [],
    })
    mocks.data = {
      thread: { id: "t1", status: "OPEN", createdById: "user-2", createdAt: "2026-12-01T08:00:00.000Z", updatedAt: "2026-12-01T08:00:00.000Z" },
      messages: [message("m1", "2026-12-01T08:00:00.000Z")],
      unreadCount: 1,
      meta: { total: 1, page: 1, limit: 100, totalPages: 1, hasNext: false, hasPrevious: false },
    }
    const { rerender } = render(
      <EntityConversationPanel entityType="COLLABORATION_CHANNEL" entityId="channel-1" />
    )
    await waitFor(() => expect(mocks.read).toHaveBeenCalledTimes(1))

    rerender(
      <EntityConversationPanel entityType="COLLABORATION_CHANNEL" entityId="channel-1" />
    )
    expect(mocks.read).toHaveBeenCalledTimes(1)

    mocks.data = {
      ...(mocks.data as object),
      messages: [
        message("m1", "2026-12-01T08:00:00.000Z"),
        message("m2", "2026-12-01T09:00:00.000Z"),
      ],
      unreadCount: 1,
    }
    rerender(
      <EntityConversationPanel entityType="COLLABORATION_CHANNEL" entityId="channel-1" />
    )
    await waitFor(() => expect(mocks.read).toHaveBeenCalledTimes(2))
  })

  it("resets draft and composer state when the channel changes", async () => {
    const user = userEvent.setup()
    const { rerender } = render(
      <EntityConversationPanel entityType="COLLABORATION_CHANNEL" entityId="channel-1" />
    )
    await user.click(screen.getByRole("button", { name: "افزودن فرد به منشن‌های پیام" }))
    await user.click(await screen.findByRole("button", { name: /همکار دوم/ }))
    await user.type(screen.getByLabelText("متن پیام"), "پیش‌نویس کانال اول")
    expect(screen.getByLabelText("متن پیام")).toHaveValue("پیش‌نویس کانال اول")

    rerender(
      <EntityConversationPanel entityType="COLLABORATION_CHANNEL" entityId="channel-2" />
    )
    expect(screen.getByLabelText("متن پیام")).toHaveValue("")
    expect(screen.queryByText("همکار دوم")).not.toBeInTheDocument()
    expect(
      screen.queryByLabelText("جست‌وجوی همکار برای منشن")
    ).not.toBeInTheDocument()
  })

  it("keeps composer draft isolated when conversation data updates", async () => {
    const user = userEvent.setup()
    const { rerender } = render(
      <EntityConversationPanel entityType="TASK" entityId="task-1" />
    )
    await user.type(screen.getByLabelText("متن پیام"), "در حال نوشتن")
    mocks.data = {
      ...(mocks.data as object),
      messages: [
        {
          id: "new-message",
          threadId: "t1",
          authorId: "user-2",
          author: { id: "user-2", fullName: "همکار" },
          senderType: "USER",
          type: "COMMENT",
          body: "پیام تازه از سرور",
          createdAt: "2026-12-02T08:00:00.000Z",
          references: [],
          attachments: [],
        },
      ],
    }
    rerender(<EntityConversationPanel entityType="TASK" entityId="task-1" />)
    expect(screen.getByLabelText("متن پیام")).toHaveValue("در حال نوشتن")
    expect(screen.getByText("پیام تازه از سرور")).toBeInTheDocument()
  })

  it("places the unread divider from lastReadAt and cached messages", () => {
    mocks.data = {
      ...(mocks.data as object),
      messages: [
        {
          id: "old-1",
          threadId: "t1",
          authorId: "user-2",
          author: { id: "user-2", fullName: "همکار" },
          senderType: "USER",
          type: "COMMENT",
          body: "پیام قدیمی",
          createdAt: "2026-12-01T08:00:00.000Z",
          references: [],
          attachments: [],
        },
        {
          id: "new-1",
          threadId: "t1",
          authorId: "user-2",
          author: { id: "user-2", fullName: "همکار" },
          senderType: "USER",
          type: "COMMENT",
          body: "پیام تازه‌تر",
          createdAt: "2026-12-01T10:00:00.000Z",
          references: [],
          attachments: [],
        },
      ],
      unreadCount: 1,
      lastReadAt: "2026-12-01T09:00:00.000Z",
    }
    render(
      <EntityConversationPanel
        entityType="COLLABORATION_CHANNEL"
        entityId="channel-1"
      />
    )
    const divider = screen.getByText(/پیام‌های نخوانده از ساعت/)
    expect(divider).toBeInTheDocument()
    const newMessage = document.getElementById("conversation-message-new-1")!
    const oldMessage = document.getElementById("conversation-message-old-1")!
    expect(newMessage).toHaveTextContent("پیام‌های نخوانده از ساعت")
    expect(oldMessage).not.toHaveTextContent("پیام‌های نخوانده از ساعت")
  })

  it("focuses and highlights a message requested by the attention desk", () => {
    mocks.data = {
      ...(mocks.data as object),
      messages: [
        {
          id: "focus-1",
          threadId: "t1",
          authorId: "user-2",
          author: { id: "user-2", fullName: "همکار" },
          senderType: "USER",
          type: "QUESTION",
          body: "پرسش مهم",
          createdAt: "2026-12-01T08:00:00.000Z",
          references: [],
          attachments: [],
        },
      ],
    }
    render(
      <EntityConversationPanel
        entityType="COLLABORATION_CHANNEL"
        entityId="channel-1"
        focusMessageId="focus-1"
      />
    )
    const target = document.getElementById("conversation-message-focus-1")!
    expect(target).toHaveClass("ring-2")
    expect(document.activeElement).toBe(target)
  })

  it("activates question badges to answer the question as a reply", async () => {
    mocks.send.mockResolvedValue({})
    mocks.data = {
      ...(mocks.data as object),
      messages: [
        {
          id: "question-1",
          threadId: "t1",
          authorId: "user-2",
          author: { id: "user-2", fullName: "فرزاد نوروزی فرد" },
          senderType: "USER",
          type: "QUESTION",
          body: "تست",
          createdAt: "2026-12-02T08:00:00.000Z",
          references: [],
          attachments: [],
        },
      ],
    }
    const user = userEvent.setup()
    render(
      <EntityConversationPanel
        entityType="COLLABORATION_CHANNEL"
        entityId="channel-1"
        embedded
      />
    )
    expect(screen.getAllByText("پرسش").length).toBeGreaterThan(0)
    expect(screen.getByText("نیازمند پاسخ")).toBeInTheDocument()
    await user.click(
      screen.getByRole("button", { name: "پاسخ به پرسش" })
    )
    expect(
      await screen.findByText(/پاسخ به فرزاد نوروزی فرد/)
    ).toBeInTheDocument()
    await user.type(screen.getByLabelText("متن پیام"), "پاسخ به پرسش")
    await user.click(screen.getByRole("button", { name: "ارسال" }))
    expect(mocks.send).toHaveBeenCalledWith(
      expect.objectContaining({
        body: "پاسخ به پرسش",
        type: "ANSWER",
        parentMessageId: "question-1",
      })
    )
  })

  it("activates the answer badge to reply to that message", async () => {
    mocks.send.mockResolvedValue({})
    mocks.data = {
      ...(mocks.data as object),
      messages: [
        {
          id: "answer-1",
          threadId: "t1",
          authorId: "user-2",
          author: { id: "user-2", fullName: "فرزاد نوروزی فرد" },
          senderType: "USER",
          type: "ANSWER",
          body: "تست",
          parentMessageId: "question-1",
          parentMessage: {
            id: "question-1",
            body: "متن پرسش قبلی",
            type: "QUESTION",
            author: { id: "user-1", fullName: "کاربر" },
          },
          createdAt: "2026-12-02T08:00:00.000Z",
          references: [],
          attachments: [],
        },
      ],
    }
    const user = userEvent.setup()
    render(
      <EntityConversationPanel
        entityType="COLLABORATION_CHANNEL"
        entityId="channel-1"
        embedded
      />
    )
    await user.click(
      screen.getByRole("button", { name: "پاسخ به این پیام" })
    )
    expect(
      await screen.findByText(/پاسخ به فرزاد نوروزی فرد/)
    ).toBeInTheDocument()
    await user.type(screen.getByLabelText("متن پیام"), "پاسخ من")
    await user.click(screen.getByRole("button", { name: "ارسال" }))
    expect(mocks.send).toHaveBeenCalledWith(
      expect.objectContaining({
        body: "پاسخ من",
        type: "ANSWER",
        parentMessageId: "answer-1",
      })
    )
  })

  it("shows the sending state for optimistic messages", () => {
    mocks.data = {
      ...(mocks.data as object),
      messages: [
        {
          id: "temp-1",
          threadId: "t1",
          authorId: "user-1",
          author: { id: "user-1", fullName: "کاربر" },
          senderType: "USER",
          type: "COMMENT",
          body: "پیام خوش‌بینانه",
          createdAt: "2026-12-02T08:00:00.000Z",
          localStatus: "SENDING",
          references: [],
          attachments: [],
        },
      ],
    }
    render(<EntityConversationPanel entityType="COMPANY" entityId="company-1" />)
    expect(screen.getByText("در حال ارسال")).toBeInTheDocument()
  })

  it.each([
    "COMPANY",
    "OPPORTUNITY",
    "TASK",
    "MEETING",
    "ACTIVITY",
    "COLLABORATION_CHANNEL",
  ] as const)("supports embedded %s conversations", (entityType) => {
    render(
      <EntityConversationPanel
        entityType={entityType}
        entityId={`${entityType.toLowerCase()}-1`}
        embedded
      />
    )
    expect(screen.getByRole("log", { name: "پیام‌های گفتگو" })).toBeInTheDocument()
    expect(screen.getByLabelText("متن پیام")).toBeInTheDocument()
  })
})
