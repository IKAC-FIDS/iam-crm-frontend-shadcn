import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { MemoryRouter, useLocation, useNavigate } from "react-router-dom"
import { beforeEach, expect, it, vi } from "vitest"

import { Button } from "@workspace/ui/components/button"

import { useAuthStore } from "@/store/authStore"
import { user } from "@/test/fixtures"

const {
  useCollaborationTopics,
  useCollaborationOverview,
  useCollaborationAttention,
  useCollaborationChannelSummary,
  useCollaborationArchived,
  joinChannel,
  createTopicMutateAsync,
} = vi.hoisted(() => ({
  useCollaborationTopics: vi.fn(),
  useCollaborationOverview: vi.fn(),
  useCollaborationAttention: vi.fn(),
  useCollaborationChannelSummary: vi.fn(),
  useCollaborationArchived: vi.fn(),
  joinChannel: vi.fn(),
  createTopicMutateAsync: vi.fn(),
}))

vi.mock("../hooks/useCollaboration", () => ({
  usePresenceHeartbeat: vi.fn(),
  useCollaborationTopics,
  useCollaborationOverview,
  useCollaborationAttention,
  useCollaborationChannelSummary,
  useCollaborationChannelSummaries: vi.fn(() => ({})),
  useCollaborationArchived,
  useCollaborationChannel: vi.fn(() => ({ data: {} })),
  useCollaborationMembers: vi.fn(() => ({
    data: { data: [] },
    isLoading: false,
  })),
  useCollaborationMutations: vi.fn(() => ({
    createTopic: {
      mutateAsync: createTopicMutateAsync,
      isPending: false,
    },
    updateTopic: { mutateAsync: vi.fn(), isPending: false },
    archiveTopic: { mutateAsync: vi.fn() },
    createChannel: {
      mutateAsync: vi.fn().mockResolvedValue({ id: "new-channel" }),
      isPending: false,
    },
    updateChannel: { mutateAsync: vi.fn(), isPending: false },
    archiveChannel: { mutateAsync: vi.fn(), isPending: false },
    restoreChannel: { mutateAsync: vi.fn(), isPending: false },
    joinChannel: { mutateAsync: joinChannel, isPending: false },
    addMember: { mutateAsync: vi.fn() },
    addMembers: { mutateAsync: vi.fn() },
    updateMemberRole: { mutateAsync: vi.fn() },
    removeMember: { mutateAsync: vi.fn() },
  })),
}))
vi.mock("../components/CollaborationNavigation", () => ({
  CollaborationNavigation: ({
    topics,
    category,
    selectedChannelId,
    onCategoryChange,
    onSelectChannel,
    onOpenFiles,
  }: {
    topics: Array<{
      id: string
      category: string
      channels: Array<{ id: string; name: string }>
    }>
    category: string
    selectedChannelId: string
    onCategoryChange: (category: "TENDER" | "INTERNAL") => void
    onSelectChannel: (
      channel: { id: string; name: string },
      topic: { id: string; category: string }
    ) => void
    onOpenFiles?: (
      channel: { id: string; name: string },
      topic: { id: string; category: string }
    ) => void
  }) => (
    <nav data-testid="collaboration-nav" data-category={category}>
      {topics.flatMap((topic) =>
        topic.channels.map((channel) => (
          <Button
            key={channel.id}
            type="button"
            aria-pressed={selectedChannelId === channel.id}
            onClick={() => onSelectChannel(channel, topic)}
          >
            {channel.name}
          </Button>
        ))
      )}
      {topics[0]?.channels[0] && onOpenFiles ? (
        <Button
          type="button"
          onClick={() =>
            onOpenFiles(topics[0].channels[0], topics[0])
          }
        >
          open-files
        </Button>
      ) : null}
      <Button type="button" onClick={() => onCategoryChange("INTERNAL")}>
        go-internal
      </Button>
      <Button type="button" onClick={() => onCategoryChange("TENDER")}>
        go-tender
      </Button>
    </nav>
  ),
}))
vi.mock("../components/CollaborationEntityDialog", () => ({
  CollaborationEntityDialog: ({
    open,
    mode,
    lockedCategory,
    onSubmit,
  }: {
    open: boolean
    mode: "topic" | "channel"
    lockedCategory?: string
    onSubmit: (value: {
      name: string
      description?: string
      category?: string
    }) => void
  }) =>
    open ? (
      <div
        data-testid="entity-dialog"
        data-mode={mode}
        data-locked-category={lockedCategory ?? ""}
      >
        <button
          type="button"
          onClick={() => onSubmit({ name: "PQC", category: "TENDER" })}
        >
          submit-topic
        </button>
      </div>
    ) : null,
}))
vi.mock("../components/CollaborationMembersPanel", () => ({
  CollaborationMembersPanel: () => <div data-testid="members-panel" />,
}))
vi.mock("@/features/conversations/components/EntityConversationPanel", () => ({
  EntityConversationPanel: ({
    entityId,
    focusMessageId,
  }: {
    entityId: string
    focusMessageId?: string
  }) => (
    <div data-testid="conversation">
      {entityId}
      {focusMessageId ? (
        <span data-testid="focus-message">{focusMessageId}</span>
      ) : null}
    </div>
  ),
}))
vi.mock("@/features/artifacts/components/ArtifactPanel", () => ({
  ArtifactPanel: ({
    entityType,
    entityId,
  }: {
    entityType: string
    entityId: string
  }) => (
    <div data-testid="artifacts">{`${entityType}:${entityId}`}</div>
  ),
}))

import {
  CollaborationPage,
  TechnicalCollaborationPage,
} from "./CollaborationPage"

function LocationProbe() {
  const location = useLocation()
  const navigate = useNavigate()
  return (
    <>
      <span data-testid="location-search">{location.search}</span>
      <Button type="button" onClick={() => navigate(-1)}>
        history-back
      </Button>
    </>
  )
}

function renderPage(
  initialEntry = "/collaboration",
  variant: "general" | "technical" = "general"
) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialEntry]}>
        {variant === "technical" ? (
          <TechnicalCollaborationPage />
        ) : (
          <CollaborationPage />
        )}
        <LocationProbe />
      </MemoryRouter>
    </QueryClientProvider>
  )
}

function chatTopics() {
  return {
    data: {
      data: [
        {
          id: "topic-1",
          name: "موضوع نمونه",
          category: "TENDER",
          unreadCount: 1,
          channels: [
            {
              id: "channel-1",
              topicId: "topic-1",
              name: "کانال نمونه",
              visibility: "PUBLIC",
              isMember: true,
              memberCount: 2,
              unreadCount: 1,
              currentUserRole: "MEMBER",
              lastMessage: {
                id: "m1",
                preview: "آخرین پیام",
                createdAt: "2026-12-27T09:00:00.000Z",
                type: "COMMENT",
                senderType: "USER",
                author: { id: "user-1", fullName: "سارا" },
              },
            },
          ],
        },
        {
          id: "topic-2",
          name: "موضوع داخلی",
          category: "INTERNAL",
          unreadCount: 2,
          channels: [
            {
              id: "internal-channel",
              topicId: "topic-2",
              name: "کانال داخلی",
              visibility: "PRIVATE",
              isMember: true,
              memberCount: 3,
              unreadCount: 2,
              currentUserRole: "MEMBER",
              lastMessage: null,
            },
          ],
        },
      ],
      totalUnreadCount: 3,
    },
    isLoading: false,
    isError: false,
  }
}

function overviewFixture() {
  return {
    data: {
      generatedAt: "2026-12-27T10:00:00.000Z",
      today: {
        topicCount: 4,
        channelCount: 6,
        unreadCount: 9,
        unreadChannelCount: 3,
        openQuestionCount: 2,
        attentionCount: 5,
      },
      categories: [
        {
          category: "TENDER",
          topicCount: 2,
          channelCount: 4,
          unreadCount: 5,
          openQuestionCount: 1,
        },
        {
          category: "INTERNAL",
          topicCount: 2,
          channelCount: 2,
          unreadCount: 4,
          openQuestionCount: 1,
        },
      ],
      activity24h: [
        {
          hourStart: "2026-12-27T08:00:00.000Z",
          messageCount: 4,
          questionCount: 2,
          unansweredCount: 1,
        },
        {
          hourStart: "2026-12-27T09:00:00.000Z",
          messageCount: 1,
          questionCount: 0,
          unansweredCount: 0,
        },
      ],
      peakUnanswered: {
        hourStart: "2026-12-27T08:00:00.000Z",
        count: 1,
      },
    },
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }
}

function technicalTopicsFixture() {
  return {
    data: {
      data: [
        {
          id: "topic-tech",
          name: "PQC",
          category: "TECHNICAL",
          unreadCount: 1,
          channels: [
            {
              id: "technical-channel",
              topicId: "topic-tech",
              name: "کانال فنی",
              visibility: "PUBLIC",
              isMember: true,
              memberCount: 2,
              unreadCount: 1,
              currentUserRole: "MEMBER",
              lastMessage: null,
            },
          ],
        },
        {
          id: "topic-tender",
          name: "موضوع مناقصه",
          category: "TENDER",
          unreadCount: 0,
          channels: [
            {
              id: "tender-channel",
              topicId: "topic-tender",
              name: "کانال غیرفنی",
              visibility: "PUBLIC",
              isMember: true,
              memberCount: 2,
              unreadCount: 0,
              currentUserRole: "MEMBER",
              lastMessage: null,
            },
          ],
        },
      ],
      totalUnreadCount: 1,
    },
    isLoading: false,
    isError: false,
  }
}

function attentionFixture() {
  return {
    data: {
      generatedAt: "2026-12-27T10:00:00.000Z",
      totals: {
        total: 2,
        unansweredQuestions: 1,
        unreadChannels: 1,
      },
      items: [
        {
          id: "question:q1",
          kind: "UNANSWERED_QUESTION",
          messageId: "q1",
          channelId: "internal-channel",
          channelName: "کانال داخلی",
          topicId: "topic-2",
          topicName: "موضوع داخلی",
          category: "INTERNAL",
          visibility: "PRIVATE",
          excerpt: "این پرسش هنوز پاسخ داده نشده است",
          author: { id: "user-2", fullName: "مریم" },
          createdAt: "2026-12-27T09:00:00.000Z",
          waitingMinutes: 45,
          unreadCount: 1,
          suggestedAction: "OPEN_CHANNEL",
        },
        {
          id: "channel:channel-1",
          kind: "UNREAD_CHANNEL",
          channelId: "channel-1",
          channelName: "کانال نمونه",
          topicId: "topic-1",
          topicName: "موضوع نمونه",
          category: "TENDER",
          visibility: "PUBLIC",
          unreadCount: 1,
          lastMessage: {
            id: "m1",
            preview: "آخرین پیام",
            createdAt: "2026-12-27T09:00:00.000Z",
            type: "COMMENT",
            senderType: "USER",
            author: { id: "user-1", fullName: "سارا" },
          },
          createdAt: "2026-12-27T09:00:00.000Z",
          waitingMinutes: 30,
          suggestedAction: "OPEN_CHANNEL",
        },
      ],
    },
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }
}

beforeEach(() => {
  vi.clearAllMocks()
  createTopicMutateAsync.mockResolvedValue({
    id: "new-topic",
    category: "TECHNICAL",
    channels: [{ id: "new-channel" }],
  })
  joinChannel.mockResolvedValue({
    channelId: "channel-1",
    userId: "user-1",
    role: "MEMBER",
  })
  useAuthStore.setState({
    user: { ...user, permissions: ["collaboration:view", "artifact:view"] },
    status: "authenticated",
  })
  useCollaborationTopics.mockReturnValue(chatTopics())
  useCollaborationOverview.mockReturnValue(overviewFixture())
  useCollaborationAttention.mockReturnValue(attentionFixture())
  useCollaborationChannelSummary.mockImplementation((channelId: string) => ({
    data: {
      channelId,
      generatedAt: "2026-12-27T10:00:00.000Z",
      memberCount: 5,
      onlineCount: 2,
      awayCount: 1,
      membersPreview: [],
      messageCount: 8,
      unreadCount: 1,
      openQuestionCount: 1,
      artifactCounts: { total: 5, image: 2, document: 1, link: 2 },
    },
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }))
  useCollaborationArchived.mockReturnValue({
    data: [],
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  })
})

it("lands on the pulse overview and opens a channel in focus mode", async () => {
  renderPage()
  expect(screen.getByText("نبض امروز")).toBeInTheDocument()
  expect(screen.getByTestId("collaboration-nav")).toBeInTheDocument()
  expect(screen.queryByTestId("conversation")).not.toBeInTheDocument()

  await userEvent.click(screen.getByRole("button", { name: "کانال نمونه" }))
  expect(screen.getByTestId("conversation")).toHaveTextContent("channel-1")
  expect(screen.getByTestId("location-search")).toHaveTextContent(
    "channel=channel-1"
  )
})

it("opens a channel directly on its files tab from the channel card action", async () => {
  renderPage()
  await userEvent.click(screen.getByRole("button", { name: "open-files" }))
  expect(screen.getByTestId("artifacts")).toHaveTextContent(
    "COLLABORATION_CHANNEL:channel-1"
  )
  expect(
    screen.getByRole("tab", { name: "فایل‌ها و لینک‌ها" })
  ).toHaveAttribute("aria-selected", "true")
  expect(screen.getByTestId("location-search")).toHaveTextContent(
    "channel=channel-1"
  )
  expect(screen.getByTestId("location-search")).toHaveTextContent("tab=files")
})

it("switches the active channel between conversation and channel-scoped artifacts", async () => {
  renderPage("/collaboration?channel=channel-1")

  expect(screen.getByTestId("conversation")).toHaveTextContent("channel-1")
  await userEvent.click(
    screen.getByRole("tab", { name: "فایل‌ها و لینک‌ها" })
  )
  expect(screen.getByTestId("artifacts")).toHaveTextContent(
    "COLLABORATION_CHANNEL:channel-1"
  )
  expect(screen.queryByTestId("conversation")).not.toBeInTheDocument()
  expect(screen.getByTestId("location-search")).toHaveTextContent("tab=files")

  await userEvent.click(screen.getByRole("tab", { name: "گفتگو" }))
  expect(screen.getByTestId("conversation")).toBeInTheDocument()
  expect(screen.getByTestId("location-search")).toHaveTextContent(
    "tab=conversation"
  )
})

it("supports deep links, channel switching and returning to overview", async () => {
  const actor = userEvent.setup()
  renderPage(
    "/collaboration?category=TENDER&channel=internal-channel&tab=files"
  )

  expect(screen.getByTestId("artifacts")).toHaveTextContent(
    "COLLABORATION_CHANNEL:internal-channel"
  )
  expect(
    screen.getByRole("tab", { name: "فایل‌ها و لینک‌ها" })
  ).toHaveAttribute("aria-selected", "true")

  await actor.click(screen.getByRole("button", { name: /تغییر کانال/ }))
  await actor.click(
    await screen.findByRole("button", { name: /کانال نمونه/ })
  )
  expect(screen.getByTestId("conversation")).toHaveTextContent("channel-1")
  expect(screen.getByTestId("location-search")).toHaveTextContent(
    "category=TENDER"
  )
  expect(screen.getByTestId("location-search")).toHaveTextContent(
    "channel=channel-1"
  )

  await actor.click(screen.getByRole("button", { name: /تغییر کانال/ }))
  await actor.click(
    await screen.findByRole("button", {
      name: /همه کانال‌ها · مرکز همکاری/,
    })
  )
  expect(screen.getByTestId("collaboration-nav")).toHaveAttribute(
    "data-category",
    "TENDER"
  )
  expect(screen.queryByTestId("conversation")).not.toBeInTheDocument()
})

it("shows category tabs and client-side search on the overview", async () => {
  const actor = userEvent.setup()
  renderPage()
  const internalCard = screen.getByRole("button", { name: /^داخلی/ })
  expect(internalCard).toHaveTextContent("۲ موضوع، ۴ خوانده‌نشده")
  await actor.click(internalCard)
  expect(screen.getByTestId("collaboration-nav")).toHaveAttribute(
    "data-category",
    "INTERNAL"
  )

  const search = screen.getByLabelText("جست‌وجو در موضوع‌ها و کانال‌ها")
  await actor.type(search, "ناموجود")
  expect(search).toHaveValue("ناموجود")
  expect(screen.getByTestId("collaboration-nav")).toBeInTheDocument()
})

it("joins a public channel in the background once per channel only when not a member", async () => {
  const topics = chatTopics()
  topics.data.data[0].channels[0].isMember = false
  useCollaborationTopics.mockReturnValue(topics)
  renderPage("/collaboration?channel=channel-1")

  await waitFor(() => expect(joinChannel).toHaveBeenCalledTimes(1))
  expect(joinChannel).toHaveBeenCalledWith("channel-1")

  await userEvent.click(
    screen.getByRole("tab", { name: "فایل‌ها و لینک‌ها" })
  )
  expect(joinChannel).toHaveBeenCalledTimes(1)
})

it("does not call join for an already joined or private channel", () => {
  const topics = chatTopics()
  topics.data.data[0].channels[0].isMember = true
  useCollaborationTopics.mockReturnValue(topics)
  renderPage("/collaboration?channel=channel-1")
  expect(joinChannel).not.toHaveBeenCalled()
})

it("restores the previous channel on browser back", async () => {
  renderPage("/collaboration?channel=channel-1")
  expect(screen.getByTestId("conversation")).toHaveTextContent("channel-1")

  await userEvent.click(screen.getByRole("button", { name: /تغییر کانال/ }))
  await userEvent.click(
    await screen.findByRole("button", { name: /کانال داخلی/ })
  )
  expect(screen.getByTestId("conversation")).toHaveTextContent(
    "internal-channel"
  )
  expect(screen.getByTestId("location-search")).toHaveTextContent(
    "channel=internal-channel"
  )

  await userEvent.click(screen.getByRole("button", { name: "history-back" }))
  expect(screen.getByTestId("conversation")).toHaveTextContent("channel-1")
})

it("opens the members sheet below the wide breakpoint and renders it once", async () => {
  renderPage("/collaboration?channel=channel-1")
  expect(screen.queryByTestId("members-panel")).not.toBeInTheDocument()
  await userEvent.click(screen.getByRole("button", { name: /اعضا/ }))
  expect(await screen.findByTestId("members-panel")).toBeInTheDocument()
  expect(screen.getAllByTestId("members-panel")).toHaveLength(1)
})

it("shows the create-topic action only with the create permission", () => {
  useAuthStore.setState({
    user: { ...user, permissions: ["collaboration:view"] },
    status: "authenticated",
  })
  const { unmount } = renderPage()
  expect(
    screen.queryByRole("button", { name: /ایجاد موضوع/ })
  ).not.toBeInTheDocument()
  unmount()

  useAuthStore.setState({
    user: {
      ...user,
      permissions: ["collaboration:view", "collaboration:topic:create"],
    },
    status: "authenticated",
  })
  renderPage()
  expect(
    screen.getByRole("button", { name: /ایجاد موضوع/ })
  ).toBeInTheDocument()
})

it("renders today's pulse stats and activity from the overview endpoint", () => {
  renderPage()
  expect(screen.getByText("نبض امروز")).toBeInTheDocument()
  expect(screen.getByText("موضوع").parentElement).toHaveTextContent("۴")
  expect(screen.getByText("کانال").parentElement).toHaveTextContent("۶")
  expect(screen.getByText("خوانده‌نشده").parentElement).toHaveTextContent("۹")
  expect(
    screen.getByRole("img", { name: "نمودار فعالیت پیام‌ها در ۲۴ ساعت گذشته" })
  ).toBeInTheDocument()
  expect(screen.getByText(/اوج پرسش‌های بی‌پاسخ:/)).toBeInTheDocument()
  expect(useCollaborationOverview).toHaveBeenCalled()
})

it("uses channel summary for header counts and the files tab counter", () => {
  renderPage("/collaboration?channel=channel-1")
  const membersButton = screen.getByRole("button", { name: /اعضا/ })
  expect(membersButton).toHaveTextContent("اعضا (۵)")
  expect(membersButton).toHaveTextContent("۲ آنلاین")
  const filesTab = screen.getByRole("tab", { name: "فایل‌ها و لینک‌ها" })
  expect(within(filesTab).getByText("۵")).toBeInTheDocument()
})

it("renders the attention desk and opens the channel and message on click", async () => {
  renderPage()
  expect(screen.getByRole("heading", { name: "میز توجه" })).toBeInTheDocument()
  expect(screen.getByText("نگاه سریع")).toBeInTheDocument()
  const excerpts = screen.getAllByText("این پرسش هنوز پاسخ داده نشده است")
  expect(excerpts.length).toBeGreaterThan(0)
  expect(excerpts[0].closest("button")).not.toBeNull()

  await userEvent.click(excerpts[0].closest("button")!)
  expect(screen.getByTestId("conversation")).toHaveTextContent(
    "internal-channel"
  )
  expect(screen.getByTestId("focus-message")).toHaveTextContent("q1")
  expect(screen.getByTestId("location-search")).toHaveTextContent(
    "category=INTERNAL"
  )
  expect(screen.getByTestId("location-search")).toHaveTextContent(
    "channel=internal-channel"
  )
  expect(screen.getByTestId("location-search")).toHaveTextContent(
    "message=q1"
  )
})

it("renders the technical workspace scoped to the technical category", async () => {
  useCollaborationTopics.mockReturnValue(technicalTopicsFixture())
  renderPage("/technical/collaboration", "technical")

  expect(
    screen.getByRole("heading", { name: "همکاری فنی" })
  ).toBeInTheDocument()
  expect(
    screen.getByText(/از سامانه‌های موجود تا موضوعات جدید مانند PQC/)
  ).toBeInTheDocument()
  expect(useCollaborationTopics).toHaveBeenCalledWith("TECHNICAL")
  expect(useCollaborationOverview).toHaveBeenCalledWith("TECHNICAL")
  expect(useCollaborationAttention).toHaveBeenCalledWith(
    20,
    true,
    "TECHNICAL"
  )
  expect(
    screen.queryByRole("button", { name: /^مناقصات/ })
  ).not.toBeInTheDocument()
  expect(
    screen.queryByRole("button", { name: "کانال غیرفنی" })
  ).not.toBeInTheDocument()

  await userEvent.click(screen.getByRole("button", { name: "کانال فنی" }))
  expect(screen.getByTestId("conversation")).toHaveTextContent(
    "technical-channel"
  )
  expect(screen.getByTestId("location-search")).toHaveTextContent(
    "category=TECHNICAL"
  )
})

it("honors technical channel and message deep links", () => {
  useCollaborationTopics.mockReturnValue(technicalTopicsFixture())
  renderPage(
    "/technical/collaboration?channel=technical-channel&message=message-7",
    "technical"
  )

  expect(screen.getByTestId("conversation")).toHaveTextContent(
    "technical-channel"
  )
  expect(screen.getByTestId("focus-message")).toHaveTextContent("message-7")
  expect(screen.getByTestId("location-search")).toHaveTextContent(
    "channel=technical-channel"
  )
})

it("keeps the new topic form and payload locked to the technical category", async () => {
  useAuthStore.setState({
    user: {
      ...user,
      permissions: ["collaboration:view", "collaboration:topic:create"],
    },
    status: "authenticated",
  })
  useCollaborationTopics.mockReturnValue(technicalTopicsFixture())
  renderPage("/technical/collaboration", "technical")

  await userEvent.click(
    screen.getByRole("button", { name: /ایجاد موضوع/ })
  )
  const dialog = screen.getByTestId("entity-dialog")
  expect(dialog).toHaveAttribute("data-mode", "topic")
  expect(dialog).toHaveAttribute("data-locked-category", "TECHNICAL")

  await userEvent.click(screen.getByRole("button", { name: "submit-topic" }))
  await waitFor(() =>
    expect(createTopicMutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({ name: "PQC", category: "TECHNICAL" })
    )
  )
})

it("keeps technical topics out of the main collaboration workspace", () => {
  const mixed = chatTopics()
  mixed.data.data.push({
    id: "topic-tech",
    name: "PQC",
    category: "TECHNICAL",
    unreadCount: 0,
    channels: [
      {
        id: "technical-channel",
        topicId: "topic-tech",
        name: "کانال فنی",
        visibility: "PUBLIC",
        isMember: true,
        memberCount: 2,
        unreadCount: 0,
        currentUserRole: "MEMBER",
        lastMessage: null,
      },
    ],
  })
  useCollaborationTopics.mockReturnValue(mixed)
  renderPage("/collaboration")

  expect(
    screen.queryByRole("button", { name: "کانال فنی" })
  ).not.toBeInTheDocument()
  expect(
    screen.getByRole("button", { name: "کانال نمونه" })
  ).toBeInTheDocument()
})

it("shows both AI assistant cards as disabled coming-soon placeholders", () => {
  renderPage()
  expect(
    screen.getByRole("button", { name: /خلاصه دستیار CRM/ })
  ).toBeDisabled()
  expect(
    screen.getByRole("button", { name: /پاسخ پیشنهادی/ })
  ).toBeDisabled()
  expect(screen.getAllByText("به‌زودی")).toHaveLength(2)
})
