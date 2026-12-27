import { useEffect } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { useQueryScope } from "@/lib/queryScope"

import {
  addCollaborationMember,
  archiveCollaborationChannel,
  archiveCollaborationTopic,
  createCollaborationChannel,
  createCollaborationTopic,
  getCollaborationChannel,
  getCollaborationMembers,
  getCollaborationTopics,
  joinCollaborationChannel,
  removeCollaborationMember,
  sendPresenceHeartbeat,
  updateCollaborationChannel,
  updateCollaborationTopic,
} from "../api/collaboration.api"
import type {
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
  topics: ["collaboration", "topics"] as const,
  channel: (id: string) => ["collaboration", "channels", id] as const,
  members: (id: string) =>
    ["collaboration", "channels", id, "members"] as const,
}

export function useCollaborationTopics() {
  const scope = useQueryScope()
  return useQuery({
    queryKey: [...collaborationKeys.topics, scope],
    queryFn: () => getCollaborationTopics(),
    refetchInterval: () =>
      document.visibilityState === "visible" ? 60_000 : false,
    refetchIntervalInBackground: false,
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
      onSuccess: refreshTopics,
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
      onSuccess: refreshTopics,
    }),
    archiveTopic: useMutation({
      mutationFn: archiveCollaborationTopic,
      onSuccess: refreshTopics,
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
      onSuccess: refreshTopics,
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
      }) => updateCollaborationChannel(id, payload),
      onSuccess: refreshTopics,
    }),
    archiveChannel: useMutation({
      mutationFn: archiveCollaborationChannel,
      onSuccess: refreshTopics,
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
        return client.invalidateQueries({
          queryKey: collaborationKeys.members(channelId),
        })
      },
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
        return client.invalidateQueries({
          queryKey: collaborationKeys.members(channelId),
        })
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
