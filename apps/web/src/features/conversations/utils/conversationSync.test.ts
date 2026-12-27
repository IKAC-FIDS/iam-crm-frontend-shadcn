import { describe, expect, it } from "vitest"

import type {
  ConversationChangesResponse,
  ConversationMessage,
  ConversationResponse,
} from "../types/conversation.types"
import {
  appendConversationMessages,
  applyConversationChanges,
  collectConversationMessages,
  collectConversationMessages as collectMessages,
  compareConversationMessages,
  dedupeAndSortMessages,
  getConversationPages,
  getMaxConversationSyncedAt,
  markConversationMessageDeleted,
  markConversationReadInCache,
  removeConversationMessage,
  replaceConversationMessage,
  updateConversationThreadStatusInCache,
  type ConversationInfiniteData,
} from "./conversationSync"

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
      createdAt: "2026-12-01T00:00:00.000Z",
      updatedAt: "2026-12-01T00:00:00.000Z",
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

function infinite(
  ...pages: ConversationResponse[]
): ConversationInfiniteData {
  return { pages, pageParams: pages.map((_, index) => index + 1) }
}

describe("conversation sync helpers", () => {
  it("sorts ascending by createdAt then id and deduplicates by id", () => {
    const sorted = dedupeAndSortMessages([
      message("b", "2026-12-01T10:00:00.000Z"),
      message("a", "2026-12-01T10:00:00.000Z"),
      message("c", "2026-12-01T09:00:00.000Z"),
      message("a", "2026-12-01T10:00:00.000Z", { body: "نسخه جدید" }),
    ])
    expect(sorted.map((item) => item.id)).toEqual(["c", "a", "b"])
    expect(sorted.find((item) => item.id === "a")?.body).toBe("نسخه جدید")
    expect(
      compareConversationMessages(
        message("a", "2026-12-01T10:00:00.000Z"),
        message("b", "2026-12-01T10:00:00.000Z")
      )
    ).toBeLessThan(0)
  })

  it("collects infinite pages oldest-first and supports legacy single-page data", () => {
    const data = infinite(
      page([
        message("m3", "2026-12-03T10:00:00.000Z"),
        message("m2", "2026-12-02T10:00:00.000Z"),
      ]),
      page([
        message("m1", "2026-12-01T10:00:00.000Z"),
        message("m2", "2026-12-02T10:00:00.000Z"),
      ])
    )
    expect(collectMessages(data).map((item) => item.id)).toEqual([
      "m1",
      "m2",
      "m3",
    ])
    expect(
      collectConversationMessages(
        page([message("x", "2026-12-01T10:00:00.000Z")])
      ).map((item) => item.id)
    ).toEqual(["x"])
    expect(getConversationPages(data)).toHaveLength(2)
    expect(getMaxConversationSyncedAt(infinite(
      page([], { syncedAt: "2026-12-01T10:00:00.000Z" }),
      page([], { syncedAt: "2026-12-03T10:00:00.000Z" })
    ))).toBe("2026-12-03T10:00:00.000Z")
  })

  it("applies new, edited and deleted changes without duplicates", () => {
    const current = infinite(
      page(
        [
          message("m2", "2026-12-02T10:00:00.000Z"),
          message("m3", "2026-12-03T10:00:00.000Z"),
        ],
        { syncedAt: "2026-12-03T10:00:01.000Z", unreadCount: 1 }
      ),
      page([message("m1", "2026-12-01T10:00:00.000Z")])
    )
    const changes: ConversationChangesResponse = {
      thread: {
        id: "thread-1",
        status: "RESOLVED",
        createdById: "user-1",
        createdAt: "2026-12-01T00:00:00.000Z",
        updatedAt: "2026-12-04T10:00:00.000Z",
      },
      messages: [
        message("m4", "2026-12-04T10:00:00.000Z", { body: "پیام جدید" }),
        message("m4", "2026-12-04T10:00:00.000Z", { body: "پیام جدید" }),
        message("m2", "2026-12-02T10:00:00.000Z", {
          body: "ویرایش‌شده",
          editedAt: "2026-12-04T09:00:00.000Z",
        }),
        message("m3", "2026-12-03T10:00:00.000Z", {
          body: null,
          deletedAt: "2026-12-04T09:30:00.000Z",
        }),
        message("m1", "2026-12-01T10:00:00.000Z", {
          body: "ویرایش قدیمی",
          editedAt: "2026-12-04T09:40:00.000Z",
        }),
      ],
      unreadCount: 3,
      lastReadAt: "2026-12-04T09:00:00.000Z",
      syncedAt: "2026-12-04T10:00:01.000Z",
    }
    const result = applyConversationChanges(current, changes)
    expect(result.hasNewMessages).toBe(true)
    const firstPage = result.data.pages[0]
    expect(firstPage.messages.map((item) => item.id)).toEqual([
      "m2",
      "m3",
      "m4",
    ])
    expect(firstPage.messages.find((item) => item.id === "m4")?.body).toBe(
      "پیام جدید"
    )
    expect(firstPage.messages.find((item) => item.id === "m2")?.body).toBe(
      "ویرایش‌شده"
    )
    expect(firstPage.messages.find((item) => item.id === "m3")).toMatchObject({
      body: null,
      deletedAt: "2026-12-04T09:30:00.000Z",
    })
    expect(firstPage.unreadCount).toBe(3)
    expect(firstPage.lastReadAt).toBe("2026-12-04T09:00:00.000Z")
    expect(firstPage.syncedAt).toBe("2026-12-04T10:00:01.000Z")
    expect(firstPage.thread?.status).toBe("RESOLVED")
    expect(
      result.data.pages[1].messages.find((item) => item.id === "m1")?.body
    ).toBe("ویرایش قدیمی")
  })

  it("does not insert an unknown message older than the page-one start", () => {
    const current = infinite(
      page(
        [
          message("m10", "2026-12-10T10:00:00.000Z"),
          message("m11", "2026-12-11T10:00:00.000Z"),
        ],
        { syncedAt: "2026-12-11T10:00:01.000Z" }
      )
    )
    const result = applyConversationChanges(current, {
      thread: current.pages[0].thread,
      messages: [
        message("old-unknown", "2026-12-01T10:00:00.000Z", {
          body: "قدیمی",
        }),
      ],
      unreadCount: 0,
      syncedAt: "2026-12-12T10:00:00.000Z",
    })
    expect(result.hasNewMessages).toBe(false)
    expect(result.data.pages[0].messages.map((item) => item.id)).toEqual([
      "m10",
      "m11",
    ])
    expect(result.data.pages[0].syncedAt).toBe("2026-12-12T10:00:00.000Z")
  })

  it("supports local cache mutations for optimistic send, edit, delete, read and status", () => {
    const current = infinite(
      page([message("m1", "2026-12-01T10:00:00.000Z")], {
        unreadCount: 2,
      })
    )
    const optimistic = message("temp-1", "2026-12-02T10:00:00.000Z", {
      body: "در حال ارسال",
      localStatus: "SENDING",
    })
    const appended = appendConversationMessages(current, [optimistic])!
    expect(appended.pages[0].messages.map((item) => item.id)).toEqual([
      "m1",
      "temp-1",
    ])

    const replaced = replaceConversationMessage(
      appended,
      "temp-1",
      message("server-1", "2026-12-02T10:00:00.000Z", { body: "ذخیره شد" })
    )!
    expect(replaced.pages[0].messages.map((item) => item.id)).toEqual([
      "m1",
      "server-1",
    ])

    const edited = replaceConversationMessage(
      replaced,
      "m1",
      message("m1", "2026-12-01T10:00:00.000Z", {
        body: "ویرایش",
        editedAt: "2026-12-02T11:00:00.000Z",
      })
    )!
    expect(edited.pages[0].messages[0].body).toBe("ویرایش")

    const deleted = markConversationMessageDeleted(
      edited,
      "m1",
      "2026-12-02T12:00:00.000Z"
    )!
    expect(deleted.pages[0].messages[0]).toMatchObject({
      body: null,
      deletedAt: "2026-12-02T12:00:00.000Z",
    })

    const read = markConversationReadInCache(
      deleted,
      "2026-12-02T13:00:00.000Z"
    )!
    expect(read.pages[0].unreadCount).toBe(0)
    expect(read.pages[0].lastReadAt).toBe("2026-12-02T13:00:00.000Z")

    const status = updateConversationThreadStatusInCache(
      read,
      "thread-1",
      "RESOLVED",
      "2026-12-03T10:00:00.000Z"
    )!
    expect(status.pages[0].thread).toMatchObject({
      status: "RESOLVED",
      updatedAt: "2026-12-03T10:00:00.000Z",
    })

    expect(
      removeConversationMessage(status, "server-1")!.pages[0].messages
    ).toHaveLength(1)
  })
})
