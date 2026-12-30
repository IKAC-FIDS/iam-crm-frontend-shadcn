export type CollaborationVisibility = "PUBLIC" | "PRIVATE"
export type CollaborationRole = "OWNER" | "ADMIN" | "MEMBER"
export type CollaborationTopicCategory = "TENDER" | "INTERNAL" | "TECHNICAL"
export type PresenceStatus = "ONLINE" | "AWAY" | "OFFLINE"

export type CollaborationLastMessage = {
  id: string
  preview: string
  createdAt: string
  type: string
  senderType: "USER" | "ASSISTANT"
  author: { id: string; fullName: string } | null
}

export type CollaborationChannel = {
  id: string
  topicId: string
  name: string
  description?: string | null
  visibility: CollaborationVisibility
  currentUserRole?: CollaborationRole | null
  isMember: boolean
  memberCount: number
  unreadCount: number
  lastMessage?: CollaborationLastMessage | null
  capabilities?: {
    canManage: boolean
    canPost: boolean
    canManageMembers: boolean
  }
}

export type CollaborationTopic = {
  id: string
  name: string
  description?: string | null
  category: CollaborationTopicCategory
  unreadCount: number
  channels: CollaborationChannel[]
}

export type CollaborationTopicsResponse = {
  data: CollaborationTopic[]
  totalUnreadCount: number
}

export type CollaborationMember = {
  channelId: string
  userId: string
  role: CollaborationRole
  joinedAt: string
  presence: PresenceStatus
  user: {
    id: string
    fullName: string
    email: string
    avatarObjectKey?: string | null
    team?: string | null
    lastSeenAt?: string | null
  }
}

export type CollaborationTodayStats = {
  topicCount: number
  channelCount: number
  unreadCount: number
  unreadChannelCount: number
  openQuestionCount: number
  attentionCount: number
}

export type CollaborationCategoryOverview = {
  category: CollaborationTopicCategory
  topicCount: number
  channelCount: number
  unreadCount: number
  openQuestionCount: number
}

export type CollaborationActivityHour = {
  hourStart: string
  messageCount: number
  questionCount: number
  unansweredCount: number
}

export type CollaborationOverview = {
  generatedAt: string
  today: CollaborationTodayStats
  categories: CollaborationCategoryOverview[]
  activity24h: CollaborationActivityHour[]
  peakUnanswered: { hourStart: string; count: number } | null
}

export type CollaborationAttentionTotals = {
  total: number
  unansweredQuestions: number
  unreadChannels: number
}

type CollaborationAttentionBase = {
  id: string
  channelId: string
  channelName: string
  topicId: string
  topicName: string
  category: CollaborationTopicCategory
  visibility: CollaborationVisibility
  unreadCount: number
  suggestedAction: "OPEN_CHANNEL"
}

export type CollaborationUnansweredAttentionItem =
  CollaborationAttentionBase & {
    kind: "UNANSWERED_QUESTION"
    messageId: string
    excerpt: string
    author: { id: string; fullName: string } | null
    createdAt: string
    waitingMinutes: number
  }

export type CollaborationUnreadChannelAttentionItem =
  CollaborationAttentionBase & {
    kind: "UNREAD_CHANNEL"
    lastMessage: CollaborationLastMessage | null
    createdAt: string | null
    waitingMinutes: number | null
  }

export type CollaborationAttentionItem =
  | CollaborationUnansweredAttentionItem
  | CollaborationUnreadChannelAttentionItem

export type CollaborationAttentionResponse = {
  generatedAt: string
  totals: CollaborationAttentionTotals
  items: CollaborationAttentionItem[]
}

export type CollaborationChannelSummary = {
  channelId: string
  generatedAt: string
  memberCount: number
  onlineCount: number
  awayCount: number
  membersPreview: Array<{
    userId: string
    fullName: string
    avatarObjectKey?: string | null
    role: CollaborationRole
    presence: PresenceStatus
  }>
  messageCount: number
  unreadCount: number
  openQuestionCount: number
  artifactCounts: {
    total: number
    image: number
    document: number
    link: number
  }
}

export type CollaborationArchivedChannel = {
  id: string
  name: string
  description?: string | null
  visibility: CollaborationVisibility
  archivedAt: string
  topic: {
    id: string
    name: string
    category: CollaborationTopicCategory
  }
}

export type CollaborationBulkAddMembersResponse = {
  channelId: string
  addedUserIds: string[]
  skippedUserIds: string[]
}
