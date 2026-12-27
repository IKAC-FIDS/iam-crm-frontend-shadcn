import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act, renderHook, waitFor } from "@testing-library/react"
import type { ReactNode } from "react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { useAuthStore } from "@/store/authStore"
import { httpError, user } from "@/test/fixtures"

import type {
  CollaborationTopicsResponse,
} from "@/features/collaboration/types/collaboration.types"
import type {
  ConversationChangesResponse,
  ConversationMessage,
  ConversationResponse,
} from "../types/conversation.types"
import { conversationKeys, useConversation, useConversationMutations } from "./useConversation"

const mocks = vi.hoisted(() => ({
  getConversation: vi.fn(),
  getConversationChanges: vi.fn(),
  createConversationMessage: vi.fn(),
  askConversationBot: vi.fn(),
  updateConversationMessage: vi.fn(),
  deleteConversationMessage: vi.fn(),
  markConversationRead: vi.fn(),
  updateConversationStatus: vi.fn(),
}))

vi.mock("../api/conversations.api", () => ({
  getConversation: (...args: unknown[]) => mocks.getConversation(...args),
  getConversationChanges: (...args: unknown[]) =>
    mocks.getConversationChanges(...args),
  createConversationMessage: (...args: unknown[]) =>
    mocks.createConversationMessage(...args),
  askConversationBot: (...args: unknown[]) => mocks.askConversationBot(...args),
  updateConversationMessage: (...args: unknown[]) =>
    mocks.updateConversationMessage(...args),
  deleteConversationMessage: (...args: unknown[]) =>
    mocks.deleteConversationMessage(...args),
  markConversationRead: (...args: unknown[]) =>
    mocks.markConversationRead(...args),
  updateConversationStatus: (...args: unknown[]) =>
    mocks.updateConversationStatus(...args),
}))

const authUser = { ...user, organizationId: "org-1", id: "user-1" }
const scope = JSON.stringify([authUser.organizationId, authUser.id])
const topicsKey = ["collaboration", "topics", scope] as const

function message(
  id: string,
  createdAt: string,
  overrides: Partial<ConversationMessage> = {}
): ConversationMessage {
  return {
    id,
    threadId: "thread-1",
    authorId: "user-1",
    author: { id: "user-1", fullName: "کاربر" },
    senderType: "USER",
    type: "COMMENT",
    body: `متن ${id}`,
    createdAt,
    references: [],
    attachments: [],
    ...overrides,
  }
}

function page(
  messages: ConversationMessage[],
  overrides: Partial<ConversationResponse> = {}
): ConversationResponse {
  return {
    thread: {
      id: "thread-1",
      status: "OPEN",
      createdById: "user-1",
      createdAt: "2026-12-01T08:00:00.000Z",
      updatedAt: "2026-12-01T08:00:00.000Z",
    },
    messages,
    unreadCount: 0,
    meta: {
      total: messages.length,
      page: 1,
      limit: 50,
      totalPages: 1,
      hasNext: false,
      hasPrevious: false,
    },
    ...overrides,
  }
}

function topicsResponse(
  overrides: { preview?: string; unreadCount?: number } = {}
): CollaborationTopicsResponse {
  return {
    data: [
      {
        id: "topic-1",
        name: "موضوع",
        category: "TENDER",
        unreadCount: overrides.unreadCount ?? 2,
        channels: [
          {
            id: "channel-1",
            topicId: "topic-1",
            name: "کانال",
            visibility: "PUBLIC",
            isMember: true,
            unreadCount: overrides.unreadCount ?? 2,
            memberCount: 2,
            currentUserRole: "MEMBER",
            lastMessage: {
              id: "m1",
              preview: overrides.preview ?? "متن m1",
              createdAt: "2026-12-01T10:00:00.000Z",
              type: "COMMENT",
              senderType: "USER",
              author: { id: "user-1", fullName: "کاربر" },
            },
          },
        ],
      },
    ],
    totalUnreadCount: overrides.unreadCount ?? 2,
  }
}

function createWrapper(client: QueryClient) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    )
  }
}

function createClient() {
  return new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
}

beforeEach(() => {
  vi.clearAllMocks()
  useAuthStore.setState({ user: authUser, status: "authenticated" })
})

describe("useConversation delta sync and mutations", () => {
  it("applies changes from syncedAt, updates cache/topics, then advances since after applying", async () => {
    mocks.getConversation.mockResolvedValue(
      page([message("m1", "2026-12-01T10:00:00.000Z")], {
        unreadCount: 2,
        syncedAt: "2026-12-01T10:00:00.000Z",
      })
    )
    mocks.getConversationChanges
      .mockResolvedValueOnce({
        thread: page([]).thread,
        messages: [
          message("m2", "2026-12-01T10:00:10.000Z", { body: "پیام جدید" }),
          message("m1", "2026-12-01T10:00:00.000Z", {
            body: "متن ویرایش‌شده",
            editedAt: "2026-12-01T10:00:09.000Z",
          }),
        ],
        unreadCount: 3,
        lastReadAt: "2026-12-01T09:50:00.000Z",
        syncedAt: "2026-12-01T10:00:11.000Z",
      } satisfies ConversationChangesResponse)
      .mockResolvedValueOnce({
        thread: page([]).thread,
        messages: [
          message("m2", "2026-12-01T10:00:10.000Z", {
            body: "پیام جدید ویرایش‌شده",
            editedAt: "2026-12-01T10:00:20.000Z",
          }),
          message("m1", "2026-12-01T10:00:00.000Z", {
            body: null,
            deletedAt: "2026-12-01T10:00:21.000Z",
          }),
        ],
        unreadCount: 1,
        syncedAt: "2026-12-01T10:00:22.000Z",
      } satisfies ConversationChangesResponse)

    const client = createClient()
    client.setQueryData(topicsKey, topicsResponse())
    const wrapper = createWrapper(client)
    const { result } = renderHook(
      () => useConversation("COLLABORATION_CHANNEL", "channel-1"),
      { wrapper }
    )

    await waitFor(() =>
      expect(result.current.data?.pages[0]?.messages).toHaveLength(2)
    )
    expect(mocks.getConversationChanges).toHaveBeenCalledWith(
      "COLLABORATION_CHANNEL",
      "channel-1",
      "2026-12-01T10:00:00.000Z",
      expect.anything()
    )
    const firstPage = result.current.data!.pages[0]
    expect(firstPage.messages.map((item) => item.id)).toEqual(["m1", "m2"])
    expect(firstPage.messages[0].body).toBe("متن ویرایش‌شده")
    expect(firstPage.unreadCount).toBe(3)
    expect(firstPage.lastReadAt).toBe("2026-12-01T09:50:00.000Z")
    expect(firstPage.syncedAt).toBe("2026-12-01T10:00:11.000Z")

    const topics = client.getQueryData<CollaborationTopicsResponse>(topicsKey)!
    expect(topics.data[0].channels[0].lastMessage?.preview).toBe("پیام جدید")
    expect(topics.data[0].channels[0].unreadCount).toBe(3)
    expect(topics.totalUnreadCount).toBe(3)

    await act(async () => {
      await client.refetchQueries({
        queryKey: [
          ...conversationKeys.detail("COLLABORATION_CHANNEL", "channel-1"),
          "changes",
          scope,
        ],
        exact: true,
      })
    })

    await waitFor(() =>
      expect(mocks.getConversationChanges).toHaveBeenLastCalledWith(
        "COLLABORATION_CHANNEL",
        "channel-1",
        "2026-12-01T10:00:11.000Z",
        expect.anything()
      )
    )
    await waitFor(() =>
      expect(result.current.data?.pages[0]?.messages[1]?.body).toBe(
        "پیام جدید ویرایش‌شده"
      )
    )
    const secondPage = result.current.data!.pages[0]
    expect(secondPage.messages[0]).toMatchObject({
      id: "m1",
      body: null,
      deletedAt: "2026-12-01T10:00:21.000Z",
    })
    expect(secondPage.unreadCount).toBe(1)
    expect(secondPage.syncedAt).toBe("2026-12-01T10:00:22.000Z")
  })

  it("falls back to full refetch polling only when syncedAt is missing", async () => {
    mocks.getConversation.mockResolvedValue(
      page([message("m1", "2026-12-01T10:00:00.000Z")])
    )
    const client = createClient()
    const wrapper = createWrapper(client)
    const { result } = renderHook(
      () => useConversation("COMPANY", "company-1"),
      { wrapper }
    )
    await waitFor(() => expect(result.current.data).toBeTruthy())

    const mainQuery = client.getQueryCache().find({
      queryKey: [...conversationKeys.detail("COMPANY", "company-1"), scope],
      exact: true,
    })
    const queryOptions = mainQuery?.options as
      | { refetchInterval?: unknown }
      | undefined
    expect(typeof queryOptions?.refetchInterval).toBe("function")
    const interval = queryOptions!.refetchInterval as (query: {
      state: { data: { pages: Array<{ syncedAt?: string }> } }
    }) => number | false | undefined
    expect(
      interval({ state: { data: { pages: [{ syncedAt: undefined }] } } })
    ).toBe(12_000)
    expect(
      interval({
        state: { data: { pages: [{ syncedAt: "2026-12-01T10:00:00.000Z" }] } },
      })
    ).toBe(false)
    expect(mocks.getConversationChanges).not.toHaveBeenCalled()
  })

  it("optimistically sends, replaces the temporary message and updates topics", async () => {
    let resolveSend!: (value: ConversationMessage) => void
    mocks.createConversationMessage.mockImplementationOnce(
      () =>
        new Promise<ConversationMessage>((resolve) => {
          resolveSend = resolve
        })
    )
    const client = createClient()
    const cacheKey = [
      ...conversationKeys.detail("COLLABORATION_CHANNEL", "channel-1"),
      scope,
    ] as const
    client.setQueryData(cacheKey, {
      pages: [page([message("m1", "2026-12-01T10:00:00.000Z")])],
      pageParams: [1],
    })
    client.setQueryData(topicsKey, topicsResponse({ preview: "متن m1", unreadCount: 0 }))
    const wrapper = createWrapper(client)
    const { result } = renderHook(
      () => useConversationMutations("COLLABORATION_CHANNEL", "channel-1"),
      { wrapper }
    )

    let sendPromise!: Promise<ConversationMessage>
    await act(async () => {
      sendPromise = result.current.send.mutateAsync({
        body: "سلام تازه",
        type: "COMMENT",
      })
    })
    await waitFor(() => {
      const cached = client.getQueryData<{ pages: ConversationResponse[] }>(
        cacheKey
      )
      const temp = cached?.pages[0].messages.find(
        (item) => item.localStatus === "SENDING"
      )
      expect(temp).toMatchObject({ body: "سلام تازه", localStatus: "SENDING" })
    })

    const serverMessage = message(
      "server-1",
      "2026-12-01T10:05:00.000Z",
      { body: "سلام تازه" }
    )
    await act(async () => {
      resolveSend(serverMessage)
      await sendPromise
    })
    const cached = client.getQueryData<{ pages: ConversationResponse[] }>(
      cacheKey
    )
    expect(cached?.pages[0].messages.map((item) => item.id)).toEqual([
      "m1",
      "server-1",
    ])
    expect(
      cached?.pages[0].messages.some((item) => item.localStatus === "SENDING")
    ).toBe(false)
    const topics = client.getQueryData<CollaborationTopicsResponse>(topicsKey)!
    expect(topics.data[0].channels[0].lastMessage).toMatchObject({
      id: "server-1",
      preview: "سلام تازه",
    })
  })

  it("clears the optimistic message on send failure without losing cache updates", async () => {
    mocks.createConversationMessage.mockRejectedValueOnce(new Error("failed"))
    const client = createClient()
    const cacheKey = [
      ...conversationKeys.detail("TASK", "task-1"),
      scope,
    ] as const
    client.setQueryData(cacheKey, {
      pages: [page([message("m1", "2026-12-01T10:00:00.000Z")])],
      pageParams: [1],
    })
    const wrapper = createWrapper(client)
    const { result } = renderHook(
      () => useConversationMutations("TASK", "task-1"),
      { wrapper }
    )

    await act(async () => {
      await result.current.send
        .mutateAsync({ body: "ناموفق", type: "COMMENT" })
        .catch(() => undefined)
    })

    await waitFor(() => {
      const cached = client.getQueryData<{ pages: ConversationResponse[] }>(
        cacheKey
      )
      expect(cached?.pages[0].messages.map((item) => item.id)).toEqual(["m1"])
    })
  })

  it("invalidates the conversation query when edit or remove returns 403", async () => {
    const client = createClient()
    const cacheKey = [
      ...conversationKeys.detail("COLLABORATION_CHANNEL", "channel-1"),
      scope,
    ] as const
    client.setQueryData(cacheKey, {
      pages: [page([message("m1", "2026-12-01T10:00:00.000Z")])],
      pageParams: [1],
    })
    const invalidateSpy = vi.spyOn(client, "invalidateQueries")
    const wrapper = createWrapper(client)
    const { result } = renderHook(
      () => useConversationMutations("COLLABORATION_CHANNEL", "channel-1"),
      { wrapper }
    )

    mocks.updateConversationMessage.mockRejectedValueOnce(
      httpError(403, { error: { message: "اجازه ویرایش ندارید." } })
    )
    await act(async () => {
      await result.current.edit
        .mutateAsync({ messageId: "m1", body: "ویرایش" })
        .catch(() => undefined)
    })
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: cacheKey })

    invalidateSpy.mockClear()
    mocks.deleteConversationMessage.mockRejectedValueOnce(
      httpError(403, { error: { message: "اجازه حذف ندارید." } })
    )
    await act(async () => {
      await result.current.remove.mutateAsync("m1").catch(() => undefined)
    })
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: cacheKey })
  })

  it("marks read directly in conversation and topics caches without refetching", async () => {
    mocks.markConversationRead.mockResolvedValue({
      unreadCount: 0,
      lastReadAt: "2026-12-01T10:10:00.000Z",
    })
    const client = createClient()
    const cacheKey = [
      ...conversationKeys.detail("COLLABORATION_CHANNEL", "channel-1"),
      scope,
    ] as const
    client.setQueryData(cacheKey, {
      pages: [page([message("m1", "2026-12-01T10:00:00.000Z")], { unreadCount: 2 })],
      pageParams: [1],
    })
    client.setQueryData(topicsKey, topicsResponse({ unreadCount: 2 }))
    const wrapper = createWrapper(client)
    const { result } = renderHook(
      () => useConversationMutations("COLLABORATION_CHANNEL", "channel-1"),
      { wrapper }
    )

    await act(async () => {
      await result.current.read.mutateAsync()
    })

    const cached = client.getQueryData<{ pages: ConversationResponse[] }>(
      cacheKey
    )
    expect(cached?.pages[0].unreadCount).toBe(0)
    expect(cached?.pages[0].lastReadAt).toBe("2026-12-01T10:10:00.000Z")
    const topics = client.getQueryData<CollaborationTopicsResponse>(topicsKey)!
    expect(topics.data[0].channels[0].unreadCount).toBe(0)
    expect(topics.data[0].unreadCount).toBe(0)
    expect(topics.totalUnreadCount).toBe(0)
    expect(mocks.markConversationRead).toHaveBeenCalledWith(
      "COLLABORATION_CHANNEL",
      "channel-1"
    )
  })
})
