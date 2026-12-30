import { useEffect } from "react"
import {
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query"

import { useQueryScope } from "@/lib/queryScope"

import {
  addCollaborationChannelMembers,
  addCollaborationMember,
  archiveCollaborationChannel,
  archiveCollaborationTopic,
  createCollaborationChannel,
  createCollaborationTopic,
  getCollaborationArchived,
  getCollaborationAttention,
  getCollaborationChannel,
  getCollaborationChannelSummary,
  getCollaborationMembers,
  getCollaborationOverview,
  getCollaborationTopics,
  joinCollaborationChannel,
  removeCollaborationMember,
  restoreCollaborationChannel,
  sendPresenceHeartbeat,
  updateCollaborationChannel,
  updateCollaborationMemberRole,
  updateCollaborationTopic,
} from "../api/collaboration.api"
import type {
  CollaborationChannelSummary,
  CollaborationRole,
  CollaborationTopicCategory,
  CollaborationTopicsResponse,
  CollaborationVisibility,
} from "../types/collaboration.types"
import {
  applyChannelMemberCountDelta,
  markChannelJoinedInTopicsCache,
  markChannelReadInTopicsCache,
  updateChannelLastMessageInTopicsCache,
} from "../utils/collaborationModel"

export const collaborationKeys = {
  all: ["collaboration"] as const,
  overview: ["collaboration", "overview"] as const,
  attention: ["collaboration", "attention"] as const,
  archived: ["collaboration", "archived"] as const,
  topics: ["collaboration", "topics"] as const,
  channel: (id: string) => ["collaboration", "channels", id] as const,
  summary: (id: string) =>
    ["collaboration", "channels", id, "summary"] as const,
  members: (id: string) =>
    ["collaboration", "channels", id, "members"] as const,
}

export function useCollaborationTopics(category?: CollaborationTopicCategory) {
  const scope = useQueryScope()
  return useQuery({
    queryKey: [...collaborationKeys.topics, scope, category ?? "ALL"],
    queryFn: () => getCollaborationTopics(category),
    refetchInterval: () =>
      document.visibilityState === "visible" ? 60_000 : false,
    refetchIntervalInBackground: false,
  })
}

export function useCollaborationOverview(
  category?: CollaborationTopicCategory
) {
  const scope = useQueryScope()
  return useQuery({
    queryKey: [...collaborationKeys.overview, scope, category ?? "ALL"],
    queryFn: () => getCollaborationOverview(category),
    refetchInterval: () =>
      document.visibilityState === "visible" ? 60_000 : false,
    refetchIntervalInBackground: false,
  })
}

export function useCollaborationAttention(
  limit = 20,
  enabled = true,
  category?: CollaborationTopicCategory
) {
  const scope = useQueryScope()
  return useQuery({
    queryKey: [...collaborationKeys.attention, scope, limit, category ?? "ALL"],
    queryFn: () => getCollaborationAttention(limit, category),
    enabled,
    refetchInterval: () =>
      document.visibilityState === "visible" ? 60_000 : false,
    refetchIntervalInBackground: false,
  })
}

export function useCollaborationChannelSummary(
  channelId: string,
  enabled = true
) {
  const scope = useQueryScope()
  return useQuery({
    queryKey: [...collaborationKeys.summary(channelId), scope],
    queryFn: () => getCollaborationChannelSummary(channelId),
    enabled: Boolean(channelId) && enabled,
    refetchInterval: () =>
      document.visibilityState === "visible" ? 45_000 : false,
    refetchIntervalInBackground: false,
  })
}

export function useCollaborationChannelSummaries(
  channelIds: string[],
  enabled = true
) {
  const scope = useQueryScope()
  return useQueries({
    queries: channelIds.map((channelId) => ({
      queryKey: [...collaborationKeys.summary(channelId), scope],
      queryFn: () => getCollaborationChannelSummary(channelId),
      enabled: enabled && Boolean(channelId),
      staleTime: 60_000,
      refetchInterval: false as const,
      refetchOnWindowFocus: false,
    })),
    combine: (results) => {
      const map: Record<string, CollaborationChannelSummary | undefined> = {}
      results.forEach((result, index) => {
        const channelId = channelIds[index]
        if (channelId && result.data) map[channelId] = result.data
      })
      return map
    },
  })
}

export function useCollaborationArchived(enabled = true) {
  const scope = useQueryScope()
  return useQuery({
    queryKey: [...collaborationKeys.archived, scope],
    queryFn: getCollaborationArchived,
    enabled,
    staleTime: 15_000,
  })
}

/** Kept for compatibility with feature dialogs; the collaboration page reads topics only. */
export function useCollaborationChannel(id: string) {
  const scope = useQueryScope()
  return useQuery({
    queryKey: [...collaborationKeys.channel(id), scope],
    queryFn: () => getCollaborationChannel(id),
    enabled: Boolean(id),
  })
}

export function useCollaborationMembers(id: string, enabled = true) {
  const scope = useQueryScope()
  return useQuery({
    queryKey: [...collaborationKeys.members(id), scope],
    queryFn: () => getCollaborationMembers(id),
    enabled: Boolean(id) && enabled,
    refetchInterval: () =>
      document.visibilityState === "visible" ? 45_000 : false,
    refetchIntervalInBackground: false,
  })
}

export function useCollaborationMutations() {
  const client = useQueryClient()

  const refreshTopics = () =>
    client.invalidateQueries({ queryKey: collaborationKeys.topics })

  const refreshInsights = () =>
    Promise.all([
      client.invalidateQueries({ queryKey: collaborationKeys.overview }),
      client.invalidateQueries({ queryKey: collaborationKeys.attention }),
    ])

  const invalidateSummary = (channelId: string) =>
    client.invalidateQueries({
      queryKey: collaborationKeys.summary(channelId),
    })

  const invalidateMembers = (channelId: string) =>
    client.invalidateQueries({
      queryKey: collaborationKeys.members(channelId),
    })

  const updateTopicsCache = (
    updater: (
      current: CollaborationTopicsResponse
    ) => CollaborationTopicsResponse
  ) => {
    client.setQueriesData<CollaborationTopicsResponse>(
      { queryKey: collaborationKeys.topics },
      (current) => (current ? updater(current) : current)
    )
  }

  return {
    createTopic: useMutation({
      mutationFn: createCollaborationTopic,
      onSuccess: () => Promise.all([refreshTopics(), refreshInsights()]),
    }),
    updateTopic: useMutation({
      mutationFn: ({
        id,
        ...payload
      }: {
        id: string
        name?: string
        description?: string
        category?: CollaborationTopicCategory
      }) => updateCollaborationTopic(id, payload),
      onSuccess: () => Promise.all([refreshTopics(), refreshInsights()]),
    }),
    archiveTopic: useMutation({
      mutationFn: archiveCollaborationTopic,
      onSuccess: () =>
        Promise.all([
          refreshTopics(),
          refreshInsights(),
          client.invalidateQueries({ queryKey: collaborationKeys.archived }),
        ]),
    }),
    createChannel: useMutation({
      mutationFn: ({
        topicId,
        name,
        description,
        visibility,
      }: {
        topicId: string
        name: string
        description?: string
        visibility: CollaborationVisibility
      }) => createCollaborationChannel(topicId, { name, description, visibility }),
      onSuccess: () => Promise.all([refreshTopics(), refreshInsights()]),
    }),
    updateChannel: useMutation({
      mutationFn: ({
        id,
        ...payload
      }: {
        id: string
        name?: string
        description?: string
        visibility?: CollaborationVisibility
        topicId?: string
      }) => updateCollaborationChannel(id, payload),
      onSuccess: (_result, { id }) =>
        Promise.all([refreshTopics(), refreshInsights(), invalidateSummary(id)]),
    }),
    archiveChannel: useMutation({
      mutationFn: archiveCollaborationChannel,
      onSuccess: (_result, channelId) =>
        Promise.all([
          refreshTopics(),
          refreshInsights(),
          invalidateSummary(channelId),
          client.invalidateQueries({ queryKey: collaborationKeys.archived }),
        ]),
    }),
    restoreChannel: useMutation({
      mutationFn: restoreCollaborationChannel,
      onSuccess: (_result, channelId) =>
        Promise.all([
          refreshTopics(),
          refreshInsights(),
          invalidateSummary(channelId),
          client.invalidateQueries({ queryKey: collaborationKeys.archived }),
        ]),
    }),
    joinChannel: useMutation({
      mutationFn: (channelId: string) => joinCollaborationChannel(channelId),
      onSuccess: (_membership, channelId) => {
        updateTopicsCache((current) =>
          markChannelJoinedInTopicsCache(current, channelId) ?? current
        )
      },
    }),
    addMember: useMutation({
      mutationFn: ({
        channelId,
        userId,
      }: {
        channelId: string
        userId: string
      }) => addCollaborationMember(channelId, userId),
      onSuccess: (_result, { channelId }) => {
        updateTopicsCache(
          (current) =>
            applyChannelMemberCountDelta(current, channelId, 1) ?? current
        )
        return Promise.all([
          invalidateMembers(channelId),
          invalidateSummary(channelId),
        ])
      },
    }),
    addMembers: useMutation({
      mutationFn: ({
        channelId,
        userIds,
        role,
      }: {
        channelId: string
        userIds: string[]
        role?: CollaborationRole
      }) => addCollaborationChannelMembers(channelId, userIds, role),
      onSuccess: (result, { channelId }) => {
        const addedCount = result?.addedUserIds?.length ?? 0
        if (addedCount > 0) {
          updateTopicsCache(
            (current) =>
              applyChannelMemberCountDelta(current, channelId, addedCount) ??
              current
          )
        }
        return Promise.all([
          invalidateMembers(channelId),
          invalidateSummary(channelId),
        ])
      },
    }),
    updateMemberRole: useMutation({
      mutationFn: ({
        channelId,
        userId,
        role,
      }: {
        channelId: string
        userId: string
        role: CollaborationRole
      }) => updateCollaborationMemberRole(channelId, userId, role),
      onSuccess: (_result, { channelId }) =>
        Promise.all([
          invalidateMembers(channelId),
          invalidateSummary(channelId),
        ]),
    }),
    removeMember: useMutation({
      mutationFn: ({
        channelId,
        userId,
      }: {
        channelId: string
        userId: string
      }) => removeCollaborationMember(channelId, userId),
      onSuccess: (_result, { channelId }) => {
        updateTopicsCache(
          (current) =>
            applyChannelMemberCountDelta(current, channelId, -1) ?? current
        )
        return Promise.all([
          invalidateMembers(channelId),
          invalidateSummary(channelId),
        ])
      },
    }),
  }
}

export function usePresenceHeartbeat() {
  useEffect(() => {
    const beat = () => {
      if (document.visibilityState === "visible") void sendPresenceHeartbeat()
    }
    beat()
    const timer = window.setInterval(beat, 60_000)
    document.addEventListener("visibilitychange", beat)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener("visibilitychange", beat)
    }
  }, [])
}

export const collaborationCacheHelpers = {
  markRead: (
    client: ReturnType<typeof useQueryClient>,
    channelId: string
  ) => {
    client.setQueriesData<CollaborationTopicsResponse>(
      { queryKey: collaborationKeys.topics },
      (current) =>
        current
          ? markChannelReadInTopicsCache(current, channelId) ?? current
          : current
    )
  },
  updateLastMessage: (
    client: ReturnType<typeof useQueryClient>,
    channelId: string,
    message: Parameters<
      typeof updateChannelLastMessageInTopicsCache
    >[2]
  ) => {
    client.setQueriesData<CollaborationTopicsResponse>(
      { queryKey: collaborationKeys.topics },
      (current) =>
        current
          ? updateChannelLastMessageInTopicsCache(
              current,
              channelId,
              message
            ) ?? current
          : current
    )
  },
}
