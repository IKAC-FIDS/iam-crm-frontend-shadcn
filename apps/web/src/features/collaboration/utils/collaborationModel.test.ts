import { describe, expect, it } from "vitest"

import type {
  CollaborationTopic,
  CollaborationTopicsResponse,
} from "../types/collaboration.types"
import {
  applyChannelMemberCountDelta,
  applyChannelSyncInTopicsCache,
  filterCollaborationTopics,
  findChannelInTopics,
  firstChannelInCategory,
  formatChannelLastMessageTime,
  formatHourLabel,
  formatWaitingMinutes,
  getCategoryStatsFromOverview,
  getCollaborationCategoryStats,
  getCollaborationOverviewStats,
  getSortedCategoryTopics,
  markChannelJoinedInTopicsCache,
  markChannelReadInTopicsCache,
  parseCollaborationTab,
  resolveCollaborationSelection,
  sortChannelsByLastMessage,
  updateChannelLastMessageInTopicsCache,
} from "./collaborationModel"

const channel = (
  id: string,
  overrides: Partial<CollaborationTopic["channels"][number]> = {}
) => ({
  id,
  topicId: "topic-1",
  name: `کانال ${id}`,
  description: null,
  visibility: "PUBLIC" as const,
  currentUserRole: "MEMBER" as const,
  isMember: true,
  memberCount: 2,
  unreadCount: 0,
  lastMessage: null,
  ...overrides,
})

const topics: CollaborationTopic[] = [
  {
    id: "topic-1",
    name: "مناقصه آب",
    description: "پروژه‌های آبی",
    category: "TENDER",
    unreadCount: 5,
    channels: [
      channel("c-old", {
        name: "عمومی قدیمی",
        unreadCount: 2,
        lastMessage: {
          id: "m1",
          preview: "پیام قدیمی",
          createdAt: "2026-12-01T10:00:00.000Z",
          type: "COMMENT",
          senderType: "USER",
          author: { id: "u1", fullName: "سارا" },
        },
      }),
      channel("c-new", {
        name: "عمومی جدید",
        unreadCount: 3,
        lastMessage: {
          id: "m2",
          preview: "پیام جدید",
          createdAt: "2026-12-03T10:00:00.000Z",
          type: "COMMENT",
          senderType: "ASSISTANT",
          author: null,
        },
      }),
      channel("c-empty", { name: "بدون پیام" }),
    ],
  },
  {
    id: "topic-2",
    name: "جلسه داخلی",
    description: "هماهنگی تیم",
    category: "INTERNAL",
    unreadCount: 4,
    channels: [
      channel("c-internal", {
        topicId: "topic-2",
        name: "گفتگوی داخلی",
        unreadCount: 4,
      }),
    ],
  },
]

describe("collaboration model", () => {
  it("computes category counts and unread totals on the client", () => {
    expect(getCollaborationCategoryStats(topics)).toEqual({
      TENDER: { topicCount: 1, channelCount: 3, unreadCount: 5 },
      INTERNAL: { topicCount: 1, channelCount: 1, unreadCount: 4 },
      TECHNICAL: { topicCount: 0, channelCount: 0, unreadCount: 0 },
    })
    expect(getCollaborationOverviewStats(topics, 12)).toEqual({
      topicCount: 2,
      channelCount: 4,
      unreadCount: 12,
    })
    expect(getCollaborationOverviewStats(topics)).toMatchObject({
      unreadCount: 9,
    })
  })

  it("sorts channels by newest last message and keeps empty channels last", () => {
    expect(
      sortChannelsByLastMessage(topics[0].channels).map((item) => item.id)
    ).toEqual(["c-new", "c-old", "c-empty"])
  })

  it("filters topics and channels by name or description on the client", () => {
    expect(
      filterCollaborationTopics(topics, "TENDER", "جدید").map((topic) => ({
        id: topic.id,
        channels: topic.channels.map((item) => item.id),
      }))
    ).toEqual([{ id: "topic-1", channels: ["c-new"] }])
    expect(
      filterCollaborationTopics(topics, "TENDER", "آبی")[0].channels
    ).toHaveLength(3)
    expect(filterCollaborationTopics(topics, "INTERNAL", "ناموجود")).toEqual(
      []
    )
  })

  it("resolves deep links from the channel even when the category differs", () => {
    const params = new URLSearchParams(
      "category=TENDER&channel=c-internal&tab=files"
    )
    const resolved = resolveCollaborationSelection(topics, params)
    expect(resolved.category).toBe("INTERNAL")
    expect(resolved.selected?.channel.id).toBe("c-internal")
    expect(resolved.tab).toBe("files")
    expect(parseCollaborationTab("conversation")).toBe("conversation")
    expect(parseCollaborationTab("bad")).toBe("conversation")
  })

  it("keeps a locked technical category even when the URL requests another one", () => {
    const technicalTopics: CollaborationTopic[] = [
      {
        id: "topic-tech",
        name: "PQC",
        description: null,
        category: "TECHNICAL",
        unreadCount: 1,
        channels: [
          channel("c-tech", {
            topicId: "topic-tech",
            name: "رمزنگاری پساکوانتومی",
            unreadCount: 1,
          }),
        ],
      },
    ]
    const resolved = resolveCollaborationSelection(
      technicalTopics,
      new URLSearchParams("category=TENDER&channel=c-internal"),
      { lockedCategory: "TECHNICAL" }
    )
    expect(resolved.category).toBe("TECHNICAL")
    expect(resolved.selected?.channel.id).toBe("c-tech")
    expect(resolved.selectedChannelId).toBe("c-tech")
  })

  it("falls back to the first channel in the requested category", () => {
    expect(
      firstChannelInCategory(topics, "TENDER")?.channel.id
    ).toBe("c-new")
    expect(
      resolveCollaborationSelection(
        topics,
        new URLSearchParams("category=TENDER&channel=missing")
      ).selectedChannelId
    ).toBe("c-new")
    expect(findChannelInTopics(topics, "c-internal")?.topic.id).toBe(
      "topic-2"
    )
    expect(
      getSortedCategoryTopics(topics, "TENDER")[0].channels.map(
        (item) => item.id
      )
    ).toEqual(["c-new", "c-old", "c-empty"])
  })

  it("updates cached topics for read, join, sync and member changes", () => {
    const response: CollaborationTopicsResponse = {
      data: topics,
      totalUnreadCount: 9,
    }
    const read = markChannelReadInTopicsCache(response, "c-new")!
    expect(findChannelInTopics(read.data, "c-new")?.channel.unreadCount).toBe(
      0
    )
    expect(findChannelInTopics(read.data, "c-new")?.topic.unreadCount).toBe(2)
    expect(read.totalUnreadCount).toBe(6)
    expect(response.totalUnreadCount).toBe(9)

    const joinable = structuredClone(response)
    const joinableChannel = findChannelInTopics(
      joinable.data,
      "c-new"
    )!.channel
    joinableChannel.isMember = false
    joinableChannel.memberCount = 2
    const joined = markChannelJoinedInTopicsCache(joinable, "c-new")!
    expect(findChannelInTopics(joined.data, "c-new")?.channel).toMatchObject({
      isMember: true,
      memberCount: 3,
    })
    expect(
      findChannelInTopics(
        markChannelJoinedInTopicsCache(joined, "c-new")!.data,
        "c-new"
      )?.channel.memberCount
    ).toBe(3)

    const synced = applyChannelSyncInTopicsCache(
      response,
      "c-new",
      {
        id: "new-message",
        preview: "پیام تازه",
        createdAt: "2026-12-27T10:00:00.000Z",
        type: "COMMENT",
        senderType: "ASSISTANT",
        author: null,
      },
      7
    )!
    expect(findChannelInTopics(synced.data, "c-new")?.channel).toMatchObject({
      unreadCount: 7,
      lastMessage: { preview: "پیام تازه" },
    })
    expect(synced.totalUnreadCount).toBe(13)

    const lastMessageUpdated = updateChannelLastMessageInTopicsCache(
      response,
      "c-new",
      {
        id: "x",
        preview: "x",
        createdAt: "2026-12-27T10:00:00.000Z",
        type: "COMMENT",
        senderType: "USER",
        author: { id: "u", fullName: "کاربر" },
      }
    )!
    expect(
      findChannelInTopics(lastMessageUpdated.data, "c-new")?.channel
        .lastMessage?.preview
    ).toBe("x")

    const delta = applyChannelMemberCountDelta(response, "c-new", -1)!
    expect(
      findChannelInTopics(delta.data, "c-new")?.channel.memberCount
    ).toBe(1)
  })

  it("maps overview categories and formats attention waiting labels", () => {
    expect(
      getCategoryStatsFromOverview({
        generatedAt: "2026-12-27T10:00:00.000Z",
        today: {
          topicCount: 3,
          channelCount: 4,
          unreadCount: 7,
          unreadChannelCount: 2,
          openQuestionCount: 1,
          attentionCount: 3,
        },
        categories: [
          {
            category: "TENDER",
            topicCount: 2,
            channelCount: 3,
            unreadCount: 5,
            openQuestionCount: 1,
          },
          {
            category: "INTERNAL",
            topicCount: 1,
            channelCount: 1,
            unreadCount: 2,
            openQuestionCount: 0,
          },
          {
            category: "TECHNICAL",
            topicCount: 0,
            channelCount: 0,
            unreadCount: 0,
            openQuestionCount: 0,
          },
        ],
        activity24h: [],
        peakUnanswered: null,
      })
    ).toEqual({
      TENDER: {
        topicCount: 2,
        channelCount: 3,
        unreadCount: 5,
        openQuestionCount: 1,
      },
      INTERNAL: {
        topicCount: 1,
        channelCount: 1,
        unreadCount: 2,
        openQuestionCount: 0,
      },
      TECHNICAL: {
        topicCount: 0,
        channelCount: 0,
        unreadCount: 0,
        openQuestionCount: 0,
      },
    })
    expect(getCategoryStatsFromOverview(undefined)).toBeUndefined()
    expect(formatWaitingMinutes(30)).toContain("۳۰")
    expect(formatWaitingMinutes(125)).toContain("۲")
    expect(formatWaitingMinutes(null)).toBe("")
    expect(formatHourLabel("2026-12-27T08:00:00.000Z")).toMatch(/[۰-۹]/)
    expect(formatHourLabel("invalid")).toBe("")
  })

  it("formats channel message time concisely for today and older dates", () => {
    const now = new Date(2026, 11, 27, 15, 0)
    const today = new Date(2026, 11, 27, 9, 30).toISOString()
    const older = new Date(2026, 11, 20, 9, 30).toISOString()
    expect(formatChannelLastMessageTime(today, now)).toMatch(/[۰-۹]/)
    expect(formatChannelLastMessageTime(older, now)).not.toBe(
      formatChannelLastMessageTime(today, now)
    )
    expect(formatChannelLastMessageTime("invalid", now)).toBe("")
  })
})
