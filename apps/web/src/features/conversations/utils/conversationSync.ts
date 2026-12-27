import type {
  ConversationChangesResponse,
  ConversationMessage,
  ConversationResponse,
  ConversationThreadStatus,
} from "../types/conversation.types"

export type ConversationInfiniteData = {
  pages: ConversationResponse[]
  pageParams: unknown[]
}

export function compareConversationMessages(
  left: ConversationMessage,
  right: ConversationMessage
) {
  const leftTime = Date.parse(left.createdAt)
  const rightTime = Date.parse(right.createdAt)
  const a = Number.isFinite(leftTime) ? leftTime : 0
  const b = Number.isFinite(rightTime) ? rightTime : 0
  if (a !== b) return a - b
  return left.id < right.id ? -1 : left.id > right.id ? 1 : 0
}

export function dedupeAndSortMessages(
  messages: readonly ConversationMessage[]
): ConversationMessage[] {
  const byId = new Map<string, ConversationMessage>()
  for (const message of messages) byId.set(message.id, message)
  return [...byId.values()].sort(compareConversationMessages)
}

export function getConversationPages(data: unknown): ConversationResponse[] {
  if (!data || typeof data !== "object") return []
  if ("pages" in data && Array.isArray((data as { pages?: unknown }).pages)) {
    return (data as { pages: ConversationResponse[] }).pages
  }
  if (
    "messages" in data &&
    Array.isArray((data as { messages?: unknown }).messages)
  ) {
    return [data as ConversationResponse]
  }
  return []
}

export function collectConversationMessages(data: unknown) {
  const pages = getConversationPages(data)
  // Pages are fetched newest first; reverse so older pages render first.
  return dedupeAndSortMessages(
    [...pages].reverse().flatMap((page) => page.messages ?? [])
  )
}

export function getMaxConversationSyncedAt(data: unknown) {
  const pages = getConversationPages(data)
  let latest: string | undefined
  let latestTime = Number.NEGATIVE_INFINITY
  for (const page of pages) {
    if (!page.syncedAt) continue
    const time = Date.parse(page.syncedAt)
    if (!Number.isFinite(time)) continue
    if (time >= latestTime) {
      latestTime = time
      latest = page.syncedAt
    }
  }
  return latest
}

function cloneInfiniteData(
  data: ConversationInfiniteData | undefined
): ConversationInfiniteData | undefined {
  if (!data) return undefined
  const pages = data.pages.map((page) => ({
    ...page,
    messages: [...page.messages],
  }))
  return { ...data, pages }
}

export function applyConversationChanges(
  data: ConversationInfiniteData,
  changes: ConversationChangesResponse
): { data: ConversationInfiniteData; hasNewMessages: boolean } {
  const next = cloneInfiniteData(data)
  if (!next || !next.pages.length) {
    return { data, hasNewMessages: false }
  }
  const first = next.pages[0]
  const locations = new Map<string, { pageIndex: number; index: number }>()
  next.pages.forEach((page, pageIndex) => {
    page.messages.forEach((message, index) => {
      locations.set(message.id, { pageIndex, index })
    })
  })
  const pageOneOldest = first.messages.length
    ? [...first.messages].sort(compareConversationMessages)[0]
    : null
  const incoming = dedupeAndSortMessages(changes.messages ?? [])
  let hasNewMessages = false

  for (const message of incoming) {
    const existing = locations.get(message.id)
    if (existing) {
      next.pages[existing.pageIndex].messages[existing.index] = message
      continue
    }
    // Unknown messages older than the cached page-one start belong to older
    // pages; do not insert them into page one. They arrive when loading history.
    if (
      pageOneOldest &&
      compareConversationMessages(message, pageOneOldest) < 0
    ) {
      continue
    }
    first.messages.push(message)
    if (!message.deletedAt) hasNewMessages = true
  }

  // Keep the latest page authoritative when an id somehow appears twice.
  const newerIds = new Set<string>()
  for (const page of next.pages) {
    page.messages = dedupeAndSortMessages(page.messages).filter((message) => {
      if (newerIds.has(message.id)) return false
      return true
    })
    for (const message of page.messages) newerIds.add(message.id)
  }
  first.unreadCount = Math.max(0, changes.unreadCount ?? 0)
  if (changes.lastReadAt !== undefined) first.lastReadAt = changes.lastReadAt
  if (changes.thread !== undefined) first.thread = changes.thread
  if (changes.syncedAt) first.syncedAt = changes.syncedAt
  return { data: next, hasNewMessages }
}

export function appendConversationMessages(
  data: ConversationInfiniteData | undefined,
  messages: readonly ConversationMessage[]
): ConversationInfiniteData | undefined {
  const next = cloneInfiniteData(data)
  const first = next?.pages[0]
  if (!next || !first) return data
  first.messages = dedupeAndSortMessages([...first.messages, ...messages])
  return next
}

export function replaceConversationMessage(
  data: ConversationInfiniteData | undefined,
  messageId: string,
  message: ConversationMessage
): ConversationInfiniteData | undefined {
  const next = cloneInfiniteData(data)
  const first = next?.pages[0]
  if (!next || !first) return data
  let replaced = false
  for (const page of next.pages) {
    page.messages = page.messages
      .filter((item) => item.id !== message.id || item.id === messageId)
      .map((item) => {
        if (item.id === messageId) {
          replaced = true
          return message
        }
        return item
      })
  }
  if (!replaced) first.messages.push(message)
  for (const page of next.pages) {
    page.messages = dedupeAndSortMessages(page.messages)
  }
  return next
}

export function removeConversationMessage(
  data: ConversationInfiniteData | undefined,
  messageId: string
): ConversationInfiniteData | undefined {
  const next = cloneInfiniteData(data)
  if (!next) return data
  for (const page of next.pages) {
    page.messages = page.messages.filter((message) => message.id !== messageId)
  }
  return next
}

export function markConversationMessageDeleted(
  data: ConversationInfiniteData | undefined,
  messageId: string,
  deletedAt: string
): ConversationInfiniteData | undefined {
  const next = cloneInfiniteData(data)
  if (!next) return data
  for (const page of next.pages) {
    page.messages = page.messages.map((message) =>
      message.id === messageId
        ? { ...message, body: null, deletedAt, localStatus: null }
        : message
    )
  }
  return next
}

export function markConversationReadInCache(
  data: ConversationInfiniteData | undefined,
  lastReadAt?: string | null
): ConversationInfiniteData | undefined {
  const next = cloneInfiniteData(data)
  if (!next) return data
  for (const page of next.pages) {
    page.unreadCount = 0
    if (lastReadAt !== undefined) page.lastReadAt = lastReadAt
  }
  return next
}

export function updateConversationThreadStatusInCache(
  data: ConversationInfiniteData | undefined,
  threadId: string,
  status: ConversationThreadStatus,
  updatedAt?: string
): ConversationInfiniteData | undefined {
  const next = cloneInfiniteData(data)
  if (!next) return data
  for (const page of next.pages) {
    if (page.thread?.id === threadId) {
      page.thread = {
        ...page.thread,
        status,
        ...(updatedAt ? { updatedAt } : {}),
      }
    }
  }
  return next
}
