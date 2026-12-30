import { api } from "@/lib/api"
import { unwrapApiResponse } from "@/lib/apiResponse"

import type {
  CollaborationArchivedChannel,
  CollaborationAttentionResponse,
  CollaborationBulkAddMembersResponse,
  CollaborationChannel,
  CollaborationChannelSummary,
  CollaborationMember,
  CollaborationOverview,
  CollaborationRole,
  CollaborationTopic,
  CollaborationTopicCategory,
  CollaborationTopicsResponse,
  CollaborationVisibility,
} from "../types/collaboration.types"

export async function getCollaborationTopics(category?: CollaborationTopicCategory) {
  const response = await api.get("/collaboration/topics", {
    params: category ? { category } : undefined,
  })
  return unwrapApiResponse<CollaborationTopicsResponse>(response.data)
}

export async function getCollaborationOverview(
  category?: CollaborationTopicCategory
) {
  const response = await api.get("/collaboration/overview", {
    params: category ? { category } : undefined,
  })
  return unwrapApiResponse<CollaborationOverview>(response.data)
}

export async function getCollaborationAttention(
  limit = 20,
  category?: CollaborationTopicCategory
) {
  const response = await api.get("/collaboration/attention", {
    params: { limit, ...(category ? { category } : {}) },
  })
  return unwrapApiResponse<CollaborationAttentionResponse>(response.data)
}

export async function getCollaborationChannelSummary(channelId: string) {
  const response = await api.get(
    `/collaboration/channels/${channelId}/summary`
  )
  return unwrapApiResponse<CollaborationChannelSummary>(response.data)
}

export async function getCollaborationArchived() {
  const response = await api.get("/collaboration/archived")
  return unwrapApiResponse<CollaborationArchivedChannel[]>(response.data)
}

export async function restoreCollaborationChannel(channelId: string) {
  const response = await api.post(
    `/collaboration/channels/${channelId}/restore`
  )
  return unwrapApiResponse<CollaborationChannel>(response.data)
}

export async function createCollaborationTopic(payload: {
  name: string
  description?: string
  category: CollaborationTopicCategory
}) {
  const response = await api.post("/collaboration/topics", payload)
  return unwrapApiResponse<CollaborationTopic>(response.data)
}

export async function updateCollaborationTopic(
  id: string,
  payload: {
    name?: string
    description?: string
    category?: CollaborationTopicCategory
  }
) {
  const response = await api.patch(`/collaboration/topics/${id}`, payload)
  return unwrapApiResponse<CollaborationTopic>(response.data)
}

export async function archiveCollaborationTopic(id: string) {
  const response = await api.delete(`/collaboration/topics/${id}`)
  return unwrapApiResponse<{ id: string; archivedAt: string }>(response.data)
}

export async function createCollaborationChannel(
  topicId: string,
  payload: {
    name: string
    description?: string
    visibility: CollaborationVisibility
  }
) {
  const response = await api.post(
    `/collaboration/topics/${topicId}/channels`,
    payload
  )
  return unwrapApiResponse<CollaborationChannel>(response.data)
}

export async function updateCollaborationChannel(
  id: string,
  payload: {
    name?: string
    description?: string
    visibility?: CollaborationVisibility
    topicId?: string
  }
) {
  const response = await api.patch(`/collaboration/channels/${id}`, payload)
  return unwrapApiResponse<CollaborationChannel>(response.data)
}

export async function archiveCollaborationChannel(id: string) {
  const response = await api.delete(`/collaboration/channels/${id}`)
  return unwrapApiResponse<{ id: string; archivedAt: string }>(response.data)
}

export async function getCollaborationChannel(id: string) {
  const response = await api.get(`/collaboration/channels/${id}`)
  return unwrapApiResponse<CollaborationChannel>(response.data)
}

export async function joinCollaborationChannel(channelId: string) {
  const response = await api.post(`/collaboration/channels/${channelId}/join`)
  return unwrapApiResponse<{
    channelId: string
    userId: string
    role: "MEMBER"
  }>(response.data)
}

export async function getCollaborationMembers(id: string) {
  const response = await api.get(`/collaboration/channels/${id}/members`)
  return unwrapApiResponse<{ data: CollaborationMember[] }>(response.data)
}

export async function addCollaborationMember(channelId: string, userId: string) {
  const response = await api.post(`/collaboration/channels/${channelId}/members`, {
    userId,
    role: "MEMBER",
  })
  return unwrapApiResponse(response.data)
}

export async function addCollaborationChannelMembers(
  channelId: string,
  userIds: string[],
  role: CollaborationRole = "MEMBER"
) {
  const response = await api.post(
    `/collaboration/channels/${channelId}/members/bulk`,
    { userIds, role }
  )
  return unwrapApiResponse<CollaborationBulkAddMembersResponse>(response.data)
}

export async function updateCollaborationMemberRole(
  channelId: string,
  userId: string,
  role: CollaborationRole
) {
  const response = await api.patch(
    `/collaboration/channels/${channelId}/members/${userId}`,
    { role }
  )
  return unwrapApiResponse(response.data)
}

export async function removeCollaborationMember(
  channelId: string,
  userId: string
) {
  const response = await api.delete(
    `/collaboration/channels/${channelId}/members/${userId}`
  )
  return unwrapApiResponse(response.data)
}

export async function sendPresenceHeartbeat() {
  const response = await api.post("/collaboration/presence/heartbeat")
  return unwrapApiResponse(response.data)
}
