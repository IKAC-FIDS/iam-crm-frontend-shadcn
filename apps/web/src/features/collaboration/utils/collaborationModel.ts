import type {
  CollaborationChannel,
  CollaborationLastMessage,
  CollaborationOverview,
  CollaborationTopic,
  CollaborationTopicCategory,
  CollaborationTopicsResponse,
} from "../types/collaboration.types"

export type CollaborationChannelView = "conversation" | "files"

export type CategoryStats = {
  topicCount: number
  channelCount: number
  unreadCount: number
  openQuestionCount?: number
}

export const EMPTY_CATEGORY_STATS: CategoryStats = {
  topicCount: 0,
  channelCount: 0,
  unreadCount: 0,
}

export const COLLABORATION_CATEGORY_LABELS: Record<
  CollaborationTopicCategory,
  string
> = {
  TENDER: "مناقصات",
  INTERNAL: "داخلی",
  TECHNICAL: "تیم فنی",
}

export function getCollaborationCategoryLabel(
  category: CollaborationTopicCategory
) {
  return COLLABORATION_CATEGORY_LABELS[category] ?? category
}

export function getCollaborationCategoryStats(
  topics: readonly CollaborationTopic[]
): Record<CollaborationTopicCategory, CategoryStats> {
  const stats: Record<CollaborationTopicCategory, CategoryStats> = {
    TENDER: { ...EMPTY_CATEGORY_STATS },
    INTERNAL: { ...EMPTY_CATEGORY_STATS },
    TECHNICAL: { ...EMPTY_CATEGORY_STATS },
  }
  for (const topic of topics) {
    const categoryStats = stats[topic.category]
    if (!categoryStats) continue
    categoryStats.topicCount += 1
    categoryStats.channelCount += topic.channels.length
    categoryStats.unreadCount += topic.channels.reduce(
      (sum, channel) => sum + Math.max(0, channel.unreadCount || 0),
      0
    )
  }
  return stats
}

export function getCategoryStatsFromOverview(
  overview: CollaborationOverview | undefined
): Record<CollaborationTopicCategory, CategoryStats> | undefined {
  if (!overview) return undefined
  const stats: Record<CollaborationTopicCategory, CategoryStats> = {
    TENDER: { ...EMPTY_CATEGORY_STATS },
    INTERNAL: { ...EMPTY_CATEGORY_STATS },
    TECHNICAL: { ...EMPTY_CATEGORY_STATS },
  }
  for (const category of overview.categories) {
    if (!stats[category.category]) continue
    stats[category.category] = {
      topicCount: category.topicCount,
      channelCount: category.channelCount,
      unreadCount: category.unreadCount,
      openQuestionCount: category.openQuestionCount,
    }
  }
  return stats
}

export function getCollaborationOverviewStats(
  topics: readonly CollaborationTopic[],
  totalUnreadCount?: number | null
) {
  const channels = topics.flatMap((topic) => topic.channels)
  const fallbackUnread = channels.reduce(
    (sum, channel) => sum + Math.max(0, channel.unreadCount || 0),
    0
  )
  return {
    topicCount: topics.length,
    channelCount: channels.length,
    unreadCount:
      typeof totalUnreadCount === "number" &&
      Number.isFinite(totalUnreadCount)
        ? Math.max(0, totalUnreadCount)
        : fallbackUnread,
  }
}

export function sortChannelsByLastMessage(
  channels: readonly CollaborationChannel[]
): CollaborationChannel[] {
  return channels
    .map((channel, index) => ({
      channel,
      index,
      time: channel.lastMessage?.createdAt
        ? Date.parse(channel.lastMessage.createdAt)
        : Number.NaN,
    }))
    .sort((left, right) => {
      const leftTime = Number.isFinite(left.time) ? left.time : null
      const rightTime = Number.isFinite(right.time) ? right.time : null
      if (leftTime !== null && rightTime !== null) {
        return rightTime - leftTime || left.index - right.index
      }
      if (leftTime !== null) return -1
      if (rightTime !== null) return 1
      return left.index - right.index
    })
    .map((item) => item.channel)
}

export function getSortedCategoryTopics(
  topics: readonly CollaborationTopic[],
  category: CollaborationTopicCategory
): CollaborationTopic[] {
  return topics
    .filter((topic) => topic.category === category)
    .map((topic) => ({
      ...topic,
      channels: sortChannelsByLastMessage(topic.channels),
    }))
}

export function filterCollaborationTopics(
  topics: readonly CollaborationTopic[],
  category: CollaborationTopicCategory,
  search: string
): CollaborationTopic[] {
  const sorted = getSortedCategoryTopics(topics, category)
  const query = search.trim().toLowerCase()
  if (!query) return sorted
  const matches = (value?: string | null) =>
    Boolean(value && value.toLowerCase().includes(query))
  return sorted.flatMap((topic) => {
    if (matches(topic.name) || matches(topic.description)) return [topic]
    const channels = topic.channels.filter(
      (channel) => matches(channel.name) || matches(channel.description)
    )
    return channels.length ? [{ ...topic, channels }] : []
  })
}

export function findChannelInTopics(
  topics: readonly CollaborationTopic[],
  channelId: string
): { topic: CollaborationTopic; channel: CollaborationChannel } | null {
  if (!channelId) return null
  for (const topic of topics) {
    const channel = topic.channels.find((item) => item.id === channelId)
    if (channel) return { topic, channel }
  }
  return null
}

export function firstChannelInCategory(
  topics: readonly CollaborationTopic[],
  category: CollaborationTopicCategory
): { topic: CollaborationTopic; channel: CollaborationChannel } | null {
  for (const topic of getSortedCategoryTopics(topics, category)) {
    if (topic.channels[0]) return { topic, channel: topic.channels[0] }
  }
  return null
}

export function parseCollaborationTab(
  value: string | null | undefined
): CollaborationChannelView {
  return value === "files" ? "files" : "conversation"
}

export function parseCollaborationCategory(
  value: string | null | undefined
): CollaborationTopicCategory | null {
  return value === "TENDER" || value === "INTERNAL" || value === "TECHNICAL"
    ? value
    : null
}

export function resolveCollaborationSelection(
  topics: readonly CollaborationTopic[],
  params: URLSearchParams,
  options?: { lockedCategory?: CollaborationTopicCategory }
) {
  const requestedChannelId = params.get("channel")?.trim() ?? ""
  const found = findChannelInTopics(topics, requestedChannelId)
  const requestedFound =
    options?.lockedCategory && found?.topic.category !== options.lockedCategory
      ? null
      : found
  const category =
    options?.lockedCategory ??
    requestedFound?.topic.category ??
    parseCollaborationCategory(params.get("category")) ??
    "TENDER"
  const selected = requestedFound ?? firstChannelInCategory(topics, category)
  return {
    category,
    selected,
    selectedChannelId: selected?.channel.id ?? requestedChannelId,
    tab: parseCollaborationTab(params.get("tab")),
    requestedChannelId,
    hasRequestedChannel: Boolean(requestedChannelId),
  }
}

const faTimeFormatter = new Intl.DateTimeFormat("fa-IR", {
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
})
const faHourFormatter = new Intl.DateTimeFormat("fa-IR", {
  hour: "2-digit",
  hourCycle: "h23",
})
const faShortDateFormatter = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
  month: "short",
  day: "numeric",
})

export function formatWaitingMinutes(minutes: number | null | undefined) {
  if (typeof minutes !== "number" || !Number.isFinite(minutes)) return ""
  const value = Math.max(0, Math.round(minutes))
  if (value < 60) {
    return `${value.toLocaleString("fa-IR")} دقیقه`
  }
  const hours = Math.floor(value / 60)
  if (hours < 24) {
    return `${hours.toLocaleString("fa-IR")} ساعت`
  }
  return `${Math.floor(hours / 24).toLocaleString("fa-IR")} روز`
}

export function formatHourLabel(value: string | null | undefined) {
  if (!value) return ""
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ""
  return faHourFormatter.format(date)
}

export function formatChannelLastMessageTime(
  value: string | null | undefined,
  now: Date = new Date()
) {
  if (!value) return ""
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ""
  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate()
  return sameDay ? faTimeFormatter.format(date) : faShortDateFormatter.format(date)
}

function cloneTopicsResponse(
  data: CollaborationTopicsResponse
): CollaborationTopicsResponse {
  return {
    ...data,
    data: data.data.map((topic) => ({
      ...topic,
      channels: topic.channels.map((channel) => ({ ...channel })),
    })),
  }
}

function recalculateUnread(data: CollaborationTopicsResponse) {
  let totalUnreadCount = 0
  data.data = data.data.map((topic) => {
    const unreadCount = topic.channels.reduce(
      (sum, channel) => sum + Math.max(0, channel.unreadCount || 0),
      0
    )
    totalUnreadCount += unreadCount
    return { ...topic, unreadCount }
  })
  data.totalUnreadCount = totalUnreadCount
  return data
}

export function markChannelReadInTopicsCache(
  data: CollaborationTopicsResponse | undefined,
  channelId: string
): CollaborationTopicsResponse | undefined {
  if (!data) return data
  const next = cloneTopicsResponse(data)
  for (const topic of next.data) {
    const channel = topic.channels.find((item) => item.id === channelId)
    if (channel) channel.unreadCount = 0
  }
  return recalculateUnread(next)
}

function channelMatches(
  topics: readonly CollaborationTopic[],
  channelId: string
) {
  return findChannelInTopics(topics, channelId)
}

export function markChannelJoinedInTopicsCache(
  data: CollaborationTopicsResponse | undefined,
  channelId: string
): CollaborationTopicsResponse | undefined {
  if (!data) return data
  const found = channelMatches(data.data, channelId)
  if (!found) return data
  const next = cloneTopicsResponse(data)
  const target = next.data
    .flatMap((topic) => topic.channels)
    .find((channel) => channel.id === channelId)
  if (target && !target.isMember) {
    target.isMember = true
    target.currentUserRole = target.currentUserRole ?? "MEMBER"
    target.memberCount = Math.max(0, target.memberCount) + 1
  }
  return next
}

export function updateChannelLastMessageInTopicsCache(
  data: CollaborationTopicsResponse | undefined,
  channelId: string,
  message: CollaborationLastMessage
): CollaborationTopicsResponse | undefined {
  if (!data) return data
  const found = channelMatches(data.data, channelId)
  if (!found) return data
  const next = cloneTopicsResponse(data)
  const target = next.data
    .flatMap((topic) => topic.channels)
    .find((channel) => channel.id === channelId)
  if (target) target.lastMessage = message
  return next
}

export function applyChannelSyncInTopicsCache(
  data: CollaborationTopicsResponse | undefined,
  channelId: string,
  message: CollaborationLastMessage,
  unreadCount: number
): CollaborationTopicsResponse | undefined {
  if (!data) return data
  const found = channelMatches(data.data, channelId)
  if (!found) return data
  const next = cloneTopicsResponse(data)
  const target = next.data
    .flatMap((topic) => topic.channels)
    .find((channel) => channel.id === channelId)
  if (target) {
    target.lastMessage = message
    target.unreadCount = Math.max(0, unreadCount || 0)
  }
  return recalculateUnread(next)
}

export function applyChannelMemberCountDelta(
  data: CollaborationTopicsResponse | undefined,
  channelId: string,
  delta: number
): CollaborationTopicsResponse | undefined {
  if (!data) return data
  const found = channelMatches(data.data, channelId)
  if (!found) return data
  const next = cloneTopicsResponse(data)
  const target = next.data
    .flatMap((topic) => topic.channels)
    .find((channel) => channel.id === channelId)
  if (target) target.memberCount = Math.max(0, target.memberCount + delta)
  return next
}
