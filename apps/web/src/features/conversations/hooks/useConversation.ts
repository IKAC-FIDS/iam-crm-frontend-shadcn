import { useEffect, useMemo, useRef } from "react"
import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query"

import { useQueryScope } from "@/lib/queryScope"
import { useAuthStore } from "@/store/authStore"
import { collaborationKeys } from "@/features/collaboration/hooks/useCollaboration"
import {
  applyChannelSyncInTopicsCache,
  markChannelReadInTopicsCache,
  updateChannelLastMessageInTopicsCache,
} from "@/features/collaboration/utils/collaborationModel"
import type {
  CollaborationLastMessage,
  CollaborationTopicsResponse,
} from "@/features/collaboration/types/collaboration.types"

import {
  createConversationMessage,
  askConversationBot,
  deleteConversationMessage,
  getConversation,
  getConversationChanges,
  markConversationRead,
  updateConversationMessage,
  updateConversationStatus,
} from "../api/conversations.api"
import type {
  ConversationEntityType,
  ConversationMessage,
  ConversationMessageType,
  ConversationThreadStatus,
} from "../types/conversation.types"
import { isForbiddenConversationError } from "../utils/conversationErrors"
import {
  appendConversationMessages,
  applyConversationChanges,
  compareConversationMessages,
  getMaxConversationSyncedAt,
  markConversationMessageDeleted,
  markConversationReadInCache,
  removeConversationMessage,
  replaceConversationMessage,
  updateConversationThreadStatusInCache,
  type ConversationInfiniteData,
} from "../utils/conversationSync"

export const conversationKeys = {
  all: ["conversations"] as const,
  detail: (type: ConversationEntityType, id: string) =>
    [...conversationKeys.all, type, id] as const,
}

const DELTA_SYNC_INTERVAL_MS = 10_000
const FALLBACK_REFETCH_INTERVAL_MS = 12_000
const topicsPreviewLength = 140

function lastMessageFromConversationMessage(
  message: ConversationMessage
): CollaborationLastMessage | null {
  if (message.deletedAt) return null
  const attachmentName =
    message.attachments?.[0]?.originalFileName ||
    message.attachments?.[0]?.name ||
    ""
  const raw =
    (message.body ?? "").trim().replace(/\s+/g, " ") ||
    (attachmentName ? `پیوست: ${attachmentName}` : "")
  if (!raw) return null
  return {
    id: message.id,
    preview:
      raw.length > topicsPreviewLength
        ? `${raw.slice(0, topicsPreviewLength)}.`
        : raw,
    createdAt: message.createdAt,
    type: message.type,
    senderType: message.senderType,
    author: message.author
      ? { id: message.author.id, fullName: message.author.fullName }
      : null,
  }
}

function updateCollaborationTopicsCache(
  client: QueryClient,
  updater: (current: CollaborationTopicsResponse) => CollaborationTopicsResponse
) {
  client.setQueriesData<CollaborationTopicsResponse>(
    { queryKey: collaborationKeys.topics },
    (current) => (current ? updater(current) : current)
  )
}

function invalidateCompanyHub(client: QueryClient, type: ConversationEntityType) {
  if (type === "COLLABORATION_CHANNEL") return
  void client.invalidateQueries({
    queryKey: [...conversationKeys.all, "company-hub"],
  })
}

function invalidateCollaborationInsights(
  client: QueryClient,
  type: ConversationEntityType,
  id: string
) {
  if (type !== "COLLABORATION_CHANNEL") return
  void client.invalidateQueries({ queryKey: collaborationKeys.overview })
  void client.invalidateQueries({ queryKey: collaborationKeys.attention })
  void client.invalidateQueries({ queryKey: collaborationKeys.summary(id) })
}

export function useConversation(
  type: ConversationEntityType,
  id: string,
  enabled = true
) {
  const scope = useQueryScope()
  const client = useQueryClient()
  const queryKey = useMemo(
    () => [...conversationKeys.detail(type, id), scope] as const,
    [scope, type, id]
  )
  const syncKey = `${scope}:${type}:${id}`
  const sinceByKey = useRef<Record<string, string>>({})

  const query = useInfiniteQuery({
    queryKey,
    queryFn: ({ pageParam, signal }) =>
      getConversation(type, id, pageParam, 50, signal),
    initialPageParam: 1,
    getNextPageParam: (lastPage) =>
      lastPage.meta.hasNext ? lastPage.meta.page + 1 : undefined,
    enabled: enabled && Boolean(id),
    // Fallback for older backends without `syncedAt`; otherwise delta sync below.
    refetchInterval: (queryState) => {
      if (document.visibilityState !== "visible") return false
      const pages = queryState.state.data?.pages
      const hasSyncedCursor = Boolean(pages?.some((page) => page.syncedAt))
      return hasSyncedCursor ? false : FALLBACK_REFETCH_INTERVAL_MS
    },
    refetchIntervalInBackground: false,
  })

  const lastSyncedAt = useMemo(
    () => getMaxConversationSyncedAt(query.data),
    [query.data]
  )

  useEffect(() => {
    if (!lastSyncedAt) return
    const existing = sinceByKey.current[syncKey]
    const existingTime = existing ? Date.parse(existing) : Number.NaN
    const nextTime = Date.parse(lastSyncedAt)
    if (
      !existing ||
      !Number.isFinite(existingTime) ||
      (Number.isFinite(nextTime) && nextTime > existingTime)
    ) {
      sinceByKey.current[syncKey] = lastSyncedAt
    }
  }, [lastSyncedAt, syncKey])

  const changesQuery = useQuery({
    queryKey: [...conversationKeys.detail(type, id), "changes", scope],
    queryFn: ({ signal }) => {
      const cached = client.getQueryData<ConversationInfiniteData>(queryKey)
      const since =
        sinceByKey.current[syncKey] ??
        getMaxConversationSyncedAt(cached)
      if (!since) throw new Error("Conversation sync cursor unavailable")
      sinceByKey.current[syncKey] = since
      return getConversationChanges(type, id, since, signal)
    },
    enabled: enabled && Boolean(id) && Boolean(lastSyncedAt),
    refetchInterval: () =>
      document.visibilityState === "visible" ? DELTA_SYNC_INTERVAL_MS : false,
    refetchIntervalInBackground: false,
    staleTime: 0,
    gcTime: 0,
    retry: false,
  })

  useEffect(() => {
    const changes = changesQuery.data
    if (!changes) return
    const since = sinceByKey.current[syncKey]
    if (!since) return
    if (
      changes.syncedAt &&
      Date.parse(changes.syncedAt) < Date.parse(since)
    ) {
      return
    }
    const cached = client.getQueryData<ConversationInfiniteData>(queryKey)
    if (!cached) {
      if (changes.syncedAt) sinceByKey.current[syncKey] = changes.syncedAt
      return
    }
    const { data, hasNewMessages } = applyConversationChanges(cached, changes)
    client.setQueryData(queryKey, data)
    if (changes.syncedAt) sinceByKey.current[syncKey] = changes.syncedAt
    if (hasNewMessages && type === "COLLABORATION_CHANNEL") {
      const latestNew = [...(changes.messages ?? [])]
        .filter((message) => !message.deletedAt)
        .sort(compareConversationMessages)
        .at(-1)
      const lastMessage = latestNew
        ? lastMessageFromConversationMessage(latestNew)
        : null
      updateCollaborationTopicsCache(client, (current) => {
        if (lastMessage) {
          return (
            applyChannelSyncInTopicsCache(
              current,
              id,
              lastMessage,
              changes.unreadCount
            ) ?? current
          )
        }
        return current
      })
    }
  }, [changesQuery.data, client, id, queryKey, syncKey, type])

  return query
}

export function useConversationMutations(
  type: ConversationEntityType,
  id: string
) {
  const scope = useQueryScope()
  const client = useQueryClient()
  const cacheKey = useMemo(
    () => [...conversationKeys.detail(type, id), scope] as const,
    [scope, type, id]
  )

  const setConversationData = (
    updater: (
      current: ConversationInfiniteData | undefined
    ) => ConversationInfiniteData | undefined
  ) => {
    client.setQueryData<ConversationInfiniteData>(cacheKey, (current) =>
      updater(current)
    )
  }

  const invalidateConversationOnForbidden = (error: unknown) => {
    if (isForbiddenConversationError(error)) {
      void client.invalidateQueries({ queryKey: cacheKey })
    }
  }

  const applyTopicsLastMessage = (message: ConversationMessage) => {
    if (type !== "COLLABORATION_CHANNEL") return
    const lastMessage = lastMessageFromConversationMessage(message)
    if (!lastMessage) return
    updateCollaborationTopicsCache(client, (current) => {
      return updateChannelLastMessageInTopicsCache(current, id, lastMessage) ?? current
    })
  }

  return {
    send: useMutation({
      mutationFn: (payload: {
        body: string
        type: ConversationMessageType
        parentMessageId?: string
        mentionedUserIds?: string[]
        references?: Array<{
          type: "COMPANY" | "OPPORTUNITY" | "TASK" | "MEETING"
          id: string
        }>
        attachmentIds?: string[]
      }) => createConversationMessage(type, id, payload),
      onMutate: async (payload) => {
        await client.cancelQueries({ queryKey: cacheKey })
        const previous =
          client.getQueryData<ConversationInfiniteData>(cacheKey)
        const user = useAuthStore.getState().user
        const tempId = `temp-${crypto.randomUUID()}`
        const optimistic: ConversationMessage = {
          id: tempId,
          threadId: previous?.pages[0]?.thread?.id ?? "",
          authorId: user?.id ?? null,
          author: user
            ? {
                id: user.id,
                fullName: user.fullName,
                avatarObjectKey: user.avatarObjectKey ?? null,
              }
            : null,
          senderType: "USER",
          type: payload.type,
          body: payload.body,
          createdAt: new Date().toISOString(),
          parentMessageId: payload.parentMessageId ?? null,
          references: [],
          attachments: [],
          localStatus: "SENDING",
        }
        if (previous) {
          const next = appendConversationMessages(previous, [optimistic])
          if (next) client.setQueryData(cacheKey, next)
        }
        return { tempId }
      },
      onError: (error, _payload, context) => {
        invalidateConversationOnForbidden(error)
        if (context?.tempId) {
          setConversationData((current) =>
            removeConversationMessage(current, context.tempId)
          )
        }
      },
      onSuccess: (message, _payload, context) => {
        setConversationData((current) => {
          if (!current) return current
          if (context?.tempId) {
            return (
              replaceConversationMessage(current, context.tempId, message) ??
              current
            )
          }
          return appendConversationMessages(current, [message]) ?? current
        })
        applyTopicsLastMessage(message)
        invalidateCompanyHub(client, type)
        invalidateCollaborationInsights(client, type, id)
      },
    }),
    bot: useMutation({
      mutationFn: (payload: {
        body: string
        requestId: string
        mentionedUserIds?: string[]
        references?: Array<{
          type: "COMPANY" | "OPPORTUNITY" | "TASK" | "MEETING"
          id: string
        }>
        attachmentIds?: string[]
      }) => askConversationBot(id, { ...payload, type: "COMMENT" }),
      onSuccess: (result) => {
        setConversationData((current) =>
          appendConversationMessages(current, [result.request, result.response])
        )
        applyTopicsLastMessage(result.response)
        invalidateCompanyHub(client, type)
        invalidateCollaborationInsights(client, type, id)
      },
      onError: invalidateConversationOnForbidden,
    }),
    read: useMutation({
      mutationFn: () => markConversationRead(type, id),
      onSuccess: (result) => {
        const lastReadAt =
          result?.lastReadAt ?? new Date().toISOString()
        setConversationData((current) =>
          markConversationReadInCache(current, lastReadAt)
        )
        if (type === "COLLABORATION_CHANNEL") {
          updateCollaborationTopicsCache(client, (current) => {
            return markChannelReadInTopicsCache(current, id) ?? current
          })
        }
        invalidateCompanyHub(client, type)
        invalidateCollaborationInsights(client, type, id)
      },
    }),
    edit: useMutation({
      mutationFn: ({ messageId, body }: { messageId: string; body: string }) =>
        updateConversationMessage(messageId, body),
      onSuccess: (message) => {
        setConversationData((current) =>
          replaceConversationMessage(current, message.id, message)
        )
        invalidateCompanyHub(client, type)
        invalidateCollaborationInsights(client, type, id)
      },
      onError: invalidateConversationOnForbidden,
    }),
    remove: useMutation({
      mutationFn: deleteConversationMessage,
      onSuccess: (result) => {
        setConversationData((current) =>
          markConversationMessageDeleted(
            current,
            result.id,
            result.deletedAt
          )
        )
        invalidateCompanyHub(client, type)
        invalidateCollaborationInsights(client, type, id)
      },
      onError: invalidateConversationOnForbidden,
    }),
    status: useMutation({
      mutationFn: ({
        threadId,
        status,
      }: {
        threadId: string
        status: ConversationThreadStatus
      }) => updateConversationStatus(threadId, status),
      onSuccess: (result) => {
        setConversationData((current) =>
          updateConversationThreadStatusInCache(
            current,
            result.id,
            result.status,
            result.updatedAt
          )
        )
        invalidateCompanyHub(client, type)
        invalidateCollaborationInsights(client, type, id)
      },
      onError: invalidateConversationOnForbidden,
    }),
  }
}

