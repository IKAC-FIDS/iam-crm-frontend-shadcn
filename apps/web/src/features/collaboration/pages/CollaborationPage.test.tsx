import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { MemoryRouter, useLocation, useNavigate } from "react-router-dom"
import { beforeEach, expect, it, vi } from "vitest"

import { Button } from "@workspace/ui/components/button"

import { useAuthStore } from "@/store/authStore"
import { user } from "@/test/fixtures"

const { useCollaborationTopics, joinChannel } = vi.hoisted(() => ({
  useCollaborationTopics: vi.fn(),
  joinChannel: vi.fn(),
}))

vi.mock("../hooks/useCollaboration", () => ({
  usePresenceHeartbeat: vi.fn(),
  useCollaborationTopics,
  useCollaborationChannel: vi.fn(() => ({ data: {} })),
  useCollaborationMembers: vi.fn(() => ({
    data: { data: [] },
    isLoading: false,
  })),
  useCollaborationMutations: vi.fn(() => ({
    createTopic: { mutateAsync: vi.fn().mockResolvedValue({ id: "new-topic", category: "TENDER", channels: [{ id: "new-channel" }] }), isPending: false },
    updateTopic: { mutateAsync: vi.fn(), isPending: false },
    archiveTopic: { mutateAsync: vi.fn() },
    createChannel: { mutateAsync: vi.fn().mockResolvedValue({ id: "new-channel" }), isPending: false },
    updateChannel: { mutateAsync: vi.fn(), isPending: false },
    archiveChannel: { mutateAsync: vi.fn() },
    joinChannel: { mutateAsync: joinChannel, isPending: false },
    addMember: { mutateAsync: vi.fn() },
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
  CollaborationEntityDialog: () => null,
}))
vi.mock("../components/CollaborationMembersPanel", () => ({
  CollaborationMembersPanel: () => <div data-testid="members-panel" />,
}))
vi.mock("@/features/conversations/components/EntityConversationPanel", () => ({
  EntityConversationPanel: ({ entityId }: { entityId: string }) => (
    <div data-testid="conversation">{entityId}</div>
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

import { CollaborationPage } from "./CollaborationPage"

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

function renderPage(initialEntry = "/collaboration") {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <CollaborationPage />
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

beforeEach(() => {
  vi.clearAllMocks()
  joinChannel.mockResolvedValue({ channelId: "channel-1", userId: "user-1", role: "MEMBER" })
  useAuthStore.setState({
    user: { ...user, permissions: ["collaboration:view", "artifact:view"] },
    status: "authenticated",
  })
  useCollaborationTopics.mockReturnValue(chatTopics())
})

it("switches the active channel between conversation and channel-scoped artifacts", async () => {
  renderPage()

  expect(screen.getByTestId("conversation")).toHaveTextContent("channel-1")
  await userEvent.click(screen.getByRole("tab", { name: "فایل‌ها و لینک‌ها" }))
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

it("supports deep links and keeps category, channel and tab in the URL", async () => {
  const actor = userEvent.setup()
  renderPage(
    "/collaboration?category=TENDER&channel=internal-channel&tab=files"
  )

  expect(screen.getByTestId("collaboration-nav")).toHaveAttribute(
    "data-category",
    "INTERNAL"
  )
  expect(screen.getByTestId("artifacts")).toHaveTextContent(
    "COLLABORATION_CHANNEL:internal-channel"
  )
  expect(
    screen.getByRole("tab", { name: "فایل‌ها و لینک‌ها" })
  ).toHaveAttribute("aria-selected", "true")

  await actor.click(screen.getByRole("button", { name: "کانال نمونه" }))
  expect(screen.getByTestId("collaboration-nav")).toHaveAttribute(
    "data-category",
    "TENDER"
  )
  expect(screen.getByTestId("location-search")).toHaveTextContent(
    "category=TENDER"
  )
  expect(screen.getByTestId("location-search")).toHaveTextContent(
    "channel=channel-1"
  )
  expect(screen.getByTestId("conversation")).toHaveTextContent("channel-1")

  await actor.click(screen.getByRole("button", { name: "go-internal" }))
  expect(screen.getByTestId("collaboration-nav")).toHaveAttribute(
    "data-category",
    "INTERNAL"
  )
  expect(screen.getByTestId("location-search")).toHaveTextContent(
    "category=INTERNAL"
  )
  expect(screen.getByTestId("location-search")).toHaveTextContent(
    "channel=internal-channel"
  )
  expect(screen.getByTestId("conversation")).toHaveTextContent(
    "internal-channel"
  )
})

it("joins a public channel in the background once per channel only when not a member", async () => {
  const topics = chatTopics()
  topics.data.data[0].channels[0].isMember = false
  useCollaborationTopics.mockReturnValue(topics)
  renderPage("/collaboration?channel=channel-1")

  await waitFor(() => expect(joinChannel).toHaveBeenCalledTimes(1))
  expect(joinChannel).toHaveBeenCalledWith("channel-1")

  // A re-render (e.g. tab change) must not trigger another join call.
  await userEvent.click(screen.getByRole("tab", { name: "فایل‌ها و لینک‌ها" }))
  expect(joinChannel).toHaveBeenCalledTimes(1)
})

it("does not call join for an already joined or private channel", () => {
  const topics = chatTopics()
  topics.data.data[0].channels[0].isMember = true
  useCollaborationTopics.mockReturnValue(topics)
  renderPage("/collaboration?channel=channel-1")
  expect(joinChannel).not.toHaveBeenCalled()
})

it("restores the previous channel and category on browser back", async () => {
  renderPage("/collaboration?channel=channel-1")
  expect(screen.getByTestId("conversation")).toHaveTextContent("channel-1")

  await userEvent.click(screen.getByRole("button", { name: "go-internal" }))
  expect(screen.getByTestId("conversation")).toHaveTextContent(
    "internal-channel"
  )
  expect(screen.getByTestId("location-search")).toHaveTextContent(
    "channel=internal-channel"
  )

  await userEvent.click(screen.getByRole("button", { name: "history-back" }))
  expect(screen.getByTestId("conversation")).toHaveTextContent("channel-1")
  expect(screen.getByTestId("collaboration-nav")).toHaveAttribute(
    "data-category",
    "TENDER"
  )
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

it("keeps compact header stats from topics and totalUnreadCount", () => {
  renderPage()
  expect(screen.getByRole("heading", { name: "مرکز همکاری" })).toBeInTheDocument()
  expect(screen.getByText(/موضوع‌ها:/).parentElement).toHaveTextContent("۲")
  expect(screen.getByText(/کانال‌ها:/).parentElement).toHaveTextContent("۲")
  expect(
    screen.getByText(/پیام‌های خوانده‌نشده:/).parentElement
  ).toHaveTextContent("۳")
})
