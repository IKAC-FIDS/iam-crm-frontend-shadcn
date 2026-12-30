import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react"
import {
  Archive,
  ArrowLeft,
  ArrowRight,
  Files,
  Hash,
  LockKeyhole,
  MessageCircleMore,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
  UsersRound,
} from "lucide-react"
import { useSearchParams } from "react-router-dom"
import { toast } from "sonner"

import { Button } from "@workspace/ui/components/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@workspace/ui/components/dropdown-menu"
import { Input } from "@workspace/ui/components/input"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@workspace/ui/components/sheet"
import { cn } from "@workspace/ui/lib/utils"

import { EntityListPage } from "@/components/shared/EntityListPage"
import { ErrorState } from "@/components/shared/ErrorState"
import { IdentityAvatar } from "@/components/shared/IdentityAvatar"
import { LoadingState } from "@/components/shared/LoadingState"
import { StatusBadge } from "@/components/shared/StatusBadge"
import { SurfaceCard } from "@/components/shared/SurfaceCard"
import { ArtifactPanel } from "@/features/artifacts/components/ArtifactPanel"
import { EntityConversationPanel } from "@/features/conversations/components/EntityConversationPanel"
import { getApiErrorMessage } from "@/lib/apiResponse"
import { useAuthStore } from "@/store/authStore"

import { CollaborationAiPlaceholderCards } from "../components/CollaborationAiPlaceholderCards"
import {
  ArchivedChannelsDialog,
  ChannelArchiveConfirmDialog,
} from "../components/CollaborationArchiveDialogs"
import { CollaborationAttentionPanel } from "../components/CollaborationAttentionPanel"
import { CollaborationChannelSwitcher } from "../components/CollaborationChannelSwitcher"
import {
  CollaborationEntityDialog,
  type CollaborationDialogValue,
} from "../components/CollaborationEntityDialog"
import { CollaborationMembersPanel } from "../components/CollaborationMembersPanel"
import { CollaborationNavigation } from "../components/CollaborationNavigation"
import { CollaborationPulseCard } from "../components/CollaborationPulseCard"
import {
  useCollaborationAttention,
  useCollaborationChannelSummaries,
  useCollaborationChannelSummary,
  useCollaborationMutations,
  useCollaborationOverview,
  useCollaborationTopics,
  usePresenceHeartbeat,
} from "../hooks/useCollaboration"
import type {
  CollaborationAttentionItem,
  CollaborationChannel,
  CollaborationTopic,
  CollaborationTopicCategory,
} from "../types/collaboration.types"
import {
  COLLABORATION_CATEGORY_LABELS,
  findChannelInTopics,
  getCategoryStatsFromOverview,
  resolveCollaborationSelection,
  type CollaborationChannelView,
} from "../utils/collaborationModel"

type DialogState = {
  mode: "topic" | "channel"
  topic?: CollaborationTopic
  channel?: CollaborationChannel
} | null

const numberFormatter = new Intl.NumberFormat("fa-IR", {
  maximumFractionDigits: 0,
})
const has = (
  permissions: readonly string[] | undefined,
  permission: string
) => Boolean(permissions?.includes(permission))

function useMediaQuery(query: string) {
  const [matches, setMatches] = useState(() => {
    if (
      typeof window === "undefined" ||
      typeof window.matchMedia !== "function"
    ) {
      return false
    }
    return window.matchMedia(query).matches
  })
  useEffect(() => {
    if (
      typeof window === "undefined" ||
      typeof window.matchMedia !== "function"
    ) {
      return undefined
    }
    const mediaQuery = window.matchMedia(query)
    const handleChange = () => setMatches(mediaQuery.matches)
    if (typeof mediaQuery.addEventListener === "function") {
      mediaQuery.addEventListener("change", handleChange)
      return () => mediaQuery.removeEventListener("change", handleChange)
    }
    mediaQuery.addListener?.(handleChange)
    return () => mediaQuery.removeListener?.(handleChange)
  }, [query])
  return matches
}

export type CollaborationPageVariant = "general" | "technical"

export function CollaborationPage({
  variant = "general",
}: {
  variant?: CollaborationPageVariant
} = {}) {
  usePresenceHeartbeat()
  const isTechnical = variant === "technical"
  const lockedCategory = isTechnical ? ("TECHNICAL" as const) : undefined
  const pageTitle = isTechnical ? "همکاری فنی" : "مرکز همکاری"
  const user = useAuthStore((state) => state.user)
  const permissions = user?.permissions
  const [searchParams, setSearchParams] = useSearchParams()
  const topics = useCollaborationTopics(lockedCategory)
  const overview = useCollaborationOverview(lockedCategory)
  const attention = useCollaborationAttention(20, true, lockedCategory)
  const mutations = useCollaborationMutations()
  const isWide = useMediaQuery("(min-width: 1536px)")
  const [dialog, setDialog] = useState<DialogState>(null)
  const [archivedOpen, setArchivedOpen] = useState(false)
  const [archiveChannelTarget, setArchiveChannelTarget] =
    useState<CollaborationChannel | null>(null)
  const [membersSheetOpen, setMembersSheetOpen] = useState(false)
  const [membersColumnVisible, setMembersColumnVisible] = useState(true)
  const [overviewSearch, setOverviewSearch] = useState("")
  const [attentionOnly, setAttentionOnly] = useState(false)
  const joinRequestedRef = useRef<Set<string>>(new Set())

  const topicList = useMemo(() => {
    const data = topics.data?.data ?? []
    return lockedCategory
      ? data.filter((topic) => topic.category === lockedCategory)
      : data.filter((topic) => topic.category !== "TECHNICAL")
  }, [lockedCategory, topics.data])
  const selectedState = useMemo(
    () =>
      resolveCollaborationSelection(
        topicList,
        searchParams,
        lockedCategory ? { lockedCategory } : undefined
      ),
    [lockedCategory, searchParams, topicList]
  )
  const { category, tab, requestedChannelId } = selectedState
  const requestedChannel = requestedChannelId
    ? findChannelInTopics(topicList, requestedChannelId)
    : null
  const focusedChannel = requestedChannel?.channel
  const focusedTopic = requestedChannel?.topic
  const focusedChannelId = focusedChannel?.id ?? ""
  const focusMessageId = searchParams.get("message")?.trim() || undefined

  const channelSummary = useCollaborationChannelSummary(
    focusedChannelId,
    Boolean(focusedChannelId)
  )
  const categoryStats = useMemo(
    () => getCategoryStatsFromOverview(overview.data),
    [overview.data]
  )
  const today = overview.data?.today
  const attentionItems = useMemo(() => {
    const items = attention.data?.items ?? []
    return lockedCategory
      ? items.filter((item) => item.category === lockedCategory)
      : items.filter((item) => item.category !== "TECHNICAL")
  }, [attention.data?.items, lockedCategory])
  const attentionChannelIds = useMemo(
    () => new Set(attentionItems.map((item) => item.channelId)),
    [attentionItems]
  )
  const questionChannelIds = useMemo(
    () =>
      new Set(
        attentionItems
          .filter((item) => item.kind === "UNANSWERED_QUESTION")
          .map((item) => item.channelId)
      ),
    [attentionItems]
  )
  const overviewTopics = useMemo(() => {
    if (!attentionOnly) return topicList
    return topicList
      .map((topic) => ({
        ...topic,
        channels: topic.channels.filter(
          (channel) =>
            channel.unreadCount > 0 ||
            attentionChannelIds.has(channel.id)
        ),
      }))
      .filter((topic) => topic.channels.length > 0)
  }, [attentionChannelIds, attentionOnly, topicList])
  const overviewChannelIds = focusedChannelId
    ? []
    : overviewTopics
        .filter((topic) => topic.category === category)
        .flatMap((topic) => topic.channels.map((channel) => channel.id))
  const channelSummaries = useCollaborationChannelSummaries(
    overviewChannelIds,
    overviewChannelIds.length > 0
  )

  const canCreateTopic = has(permissions, "collaboration:topic:create")
  const canCreateChannel = has(permissions, "collaboration:channel:create")
  const canUpdateTopic = has(permissions, "collaboration:topic:update")
  const canDeleteTopic = has(permissions, "collaboration:topic:delete")
  const canUpdateChannel = has(permissions, "collaboration:channel:update")
  const canDeleteChannel = has(permissions, "collaboration:channel:delete")
  const canManageMembers =
    has(permissions, "collaboration:member:manage") &&
    Boolean(focusedChannelId)

  function updateParams(patch: {
    category?: CollaborationTopicCategory
    channel?: string
    tab?: CollaborationChannelView
    message?: string
  }) {
    const next = new URLSearchParams(searchParams)
    if (patch.category !== undefined) next.set("category", patch.category)
    if (patch.channel !== undefined) {
      if (patch.channel) next.set("channel", patch.channel)
      else next.delete("channel")
    }
    if (patch.tab !== undefined) next.set("tab", patch.tab)
    if (patch.message !== undefined) {
      if (patch.message) next.set("message", patch.message)
      else next.delete("message")
    }
    setSearchParams(next)
  }

  function handleCategoryChange(nextCategory: CollaborationTopicCategory) {
    if (lockedCategory) return
    updateParams({
      category: nextCategory,
      channel: "",
      message: "",
    })
  }

  function handleSelectChannel(
    channel: CollaborationChannel,
    topic: CollaborationTopic
  ) {
    setMembersSheetOpen(false)
    updateParams({
      category: topic.category,
      channel: channel.id,
      tab: "conversation",
      message: "",
    })
  }

  function handleBackToOverview() {
    setMembersSheetOpen(false)
    updateParams({ channel: "", message: "" })
  }

  function handleTabChange(nextTab: CollaborationChannelView) {
    updateParams({
      tab: nextTab,
      ...(nextTab === "files" ? { message: "" } : {}),
    })
  }

  function handleOpenChannelFiles(
    channel: CollaborationChannel,
    topic: CollaborationTopic
  ) {
    setMembersSheetOpen(false)
    updateParams({
      category: topic.category,
      channel: channel.id,
      tab: "files",
      message: "",
    })
  }

  function handleOpenAttentionItem(item: CollaborationAttentionItem) {
    setMembersSheetOpen(false)
    updateParams({
      category: item.category,
      channel: item.channelId,
      tab: "conversation",
      message:
        item.kind === "UNANSWERED_QUESTION" ? item.messageId : "",
    })
  }

  useEffect(() => {
    if (!focusedChannel) return
    if (
      focusedChannel.visibility !== "PUBLIC" ||
      focusedChannel.isMember ||
      joinRequestedRef.current.has(focusedChannel.id)
    ) {
      return
    }
    joinRequestedRef.current.add(focusedChannel.id)
    const joinMutation = mutations.joinChannel
    if (!joinMutation?.mutateAsync) return
    void joinMutation
      .mutateAsync(focusedChannel.id)
      .catch((error: unknown) => {
        toast.error(
          getApiErrorMessage(error, "عضویت در کانال انجام نشد.")
        )
      })
  }, [focusedChannel, mutations.joinChannel])

  async function submit(value: CollaborationDialogValue) {
    if (!dialog) return
    try {
      if (dialog.mode === "topic") {
        const resolvedCategory =
          lockedCategory ?? value.category ?? category
        if (dialog.topic)
          await mutations.updateTopic.mutateAsync({
            id: dialog.topic.id,
            name: value.name,
            description: value.description,
            category: resolvedCategory,
          })
        else {
          const created = await mutations.createTopic.mutateAsync({
            name: value.name,
            description: value.description,
            category: resolvedCategory,
          })
          const createdChannelId = created.channels?.[0]?.id
          if (createdChannelId) {
            updateParams({
              category:
                lockedCategory ?? created.category ?? resolvedCategory,
              channel: createdChannelId,
              tab: "conversation",
              message: "",
            })
          }
        }
      } else if (dialog.channel) {
        await mutations.updateChannel.mutateAsync({
          id: dialog.channel.id,
          name: value.name,
          description: value.description,
          visibility: value.visibility,
          topicId: value.topicId,
        })
        const targetTopic = topicList.find(
          (topic) => topic.id === value.topicId
        )
        if (
          targetTopic &&
          targetTopic.category !== category &&
          focusedChannelId === dialog.channel.id
        ) {
          updateParams({
            category: targetTopic.category,
            channel: dialog.channel.id,
            tab,
            message: "",
          })
        }
      } else if (dialog.topic) {
        const targetTopicId = value.topicId ?? dialog.topic.id
        const targetTopic =
          topicList.find((topic) => topic.id === targetTopicId) ??
          dialog.topic
        const created = await mutations.createChannel.mutateAsync({
          topicId: targetTopicId,
          name: value.name,
          description: value.description,
          visibility: value.visibility ?? "PUBLIC",
        })
        updateParams({
          category: targetTopic.category,
          channel: created.id,
          tab: "conversation",
          message: "",
        })
      }
      toast.success(
        isTechnical
          ? "تغییرات همکاری فنی ذخیره شد"
          : "تغییرات مرکز همکاری ذخیره شد"
      )
      setDialog(null)
    } catch (error) {
      toast.error(getApiErrorMessage(error, "ذخیره تغییرات انجام نشد"))
    }
  }

  async function archiveTopic(topic: CollaborationTopic) {
    await mutations.archiveTopic.mutateAsync(topic.id)
    toast.success("موضوع بایگانی شد")
  }

  async function requestArchiveChannel(channel: CollaborationChannel) {
    setArchiveChannelTarget(channel)
  }

  async function confirmArchiveChannel() {
    if (!archiveChannelTarget) return
    try {
      await mutations.archiveChannel.mutateAsync(archiveChannelTarget.id)
      toast.success("کانال بایگانی شد")
      if (focusedChannelId === archiveChannelTarget.id) {
        updateParams({ channel: "", message: "" })
      }
      setArchiveChannelTarget(null)
    } catch (error) {
      toast.error(getApiErrorMessage(error, "بایگانی کانال انجام نشد"))
    }
  }

  const memberCount =
    channelSummary.data?.memberCount ?? focusedChannel?.memberCount ?? 0
  const onlineCount = channelSummary.data?.onlineCount
  const filesCount = channelSummary.data?.artifactCounts.total
  const membersPreview = channelSummary.data?.membersPreview ?? []
  const topicOptions = useMemo(
    () =>
      topicList.map((topic) => ({
        id: topic.id,
        name: topic.name,
        category: topic.category,
      })),
    [topicList]
  )

  function renderOverview() {
    const focusSearch = () => {
      const input = document.getElementById(
        "collaboration-overview-search"
      ) as HTMLInputElement | null
      input?.focus()
      input?.scrollIntoView?.({ block: "center", behavior: "smooth" })
    }
    return (
      <div className="collaboration-overview flex min-w-0 flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl leading-8 font-extrabold tracking-tight text-[var(--app-heading)]">
                {pageTitle}
              </h1>
              <StatusBadge size="xs" tone="primary" dot={false}>
                {isTechnical ? "تیم فنی" : "همکاری سازمانی"}
              </StatusBadge>
            </div>
            <p className="mt-1 text-[11px] text-[var(--app-text-secondary)]">
              {isTechnical
                ? "موضوع‌های تخصصی تیم فنی؛ از سامانه‌های موجود تا موضوعات جدید مانند PQC"
                : "موضوع‌ها، کانال‌ها و گفتگوهای سازمان در یک فضای یکپارچه"}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="h-10 w-10 rounded-xl md:hidden"
              aria-label={`جست‌وجو در ${pageTitle}`}
              onClick={focusSearch}
            >
              <Search className="size-4" aria-hidden="true" />
            </Button>
            {canDeleteChannel ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-10 gap-1.5 rounded-xl px-3 text-xs"
                onClick={() => setArchivedOpen(true)}
              >
                <Archive className="size-4" aria-hidden="true" />
                بایگانی‌ها
              </Button>
            ) : null}
            {canCreateTopic ? (
              <Button
                type="button"
                className="h-10 gap-1.5 rounded-xl px-4 text-xs shadow-[var(--app-shadow-card)]"
                onClick={() => setDialog({ mode: "topic" })}
              >
                <Plus className="size-4" aria-hidden="true" />
                ایجاد موضوع
              </Button>
            ) : null}
          </div>
        </div>

        <div className="grid min-w-0 gap-3 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,0.92fr)] lg:items-center">
          <div
            className={cn(
              "grid gap-2",
              isTechnical ? "grid-cols-1" : "grid-cols-2"
            )}
          >
            {(
              isTechnical
                ? [[
                    "TECHNICAL",
                    COLLABORATION_CATEGORY_LABELS.TECHNICAL,
                  ] as const]
                : ([
                    ["TENDER", COLLABORATION_CATEGORY_LABELS.TENDER],
                    ["INTERNAL", COLLABORATION_CATEGORY_LABELS.INTERNAL],
                  ] as const)
            ).map(([value, label]) => {
              const active = category === value
              const stats = categoryStats?.[value]
              return (
                <Button
                  key={value}
                  type="button"
                  variant="ghost"
                  aria-pressed={active}
                  className={cn(
                    "h-auto w-full items-center justify-between gap-2 rounded-2xl border p-3 text-start font-normal transition-colors",
                    active
                      ? "border-[var(--app-primary)]/45 bg-[var(--app-surface)] text-[var(--app-heading)] shadow-[var(--app-shadow-card)] hover:bg-[var(--app-surface)]"
                      : "border-[var(--app-divider)] bg-[var(--app-surface)]/55 text-[var(--app-text-secondary)] hover:bg-[var(--app-surface)]"
                  )}
                  onClick={() => handleCategoryChange(value)}
                >
                  <span className="flex min-w-0 flex-col items-start gap-1">
                    <span className="flex items-center gap-1.5 text-xs font-bold">
                      <span
                        className={cn(
                          "size-2 rounded-full",
                          active
                            ? "bg-[var(--app-primary)]"
                            : "border border-[var(--app-divider)] bg-transparent"
                        )}
                        aria-hidden="true"
                      />
                      {label}
                    </span>
                    <span className="text-[10px] tabular-nums">
                      {stats
                        ? `${numberFormatter.format(stats.topicCount)} موضوع، ${numberFormatter.format(stats.unreadCount)} خوانده‌نشده`
                        : "—"}
                    </span>
                  </span>
                  <ArrowLeft
                    className={cn(
                      "size-3.5 shrink-0",
                      active
                        ? "text-[var(--app-primary)]"
                        : "text-[var(--app-icon-muted)]"
                    )}
                    aria-hidden="true"
                  />
                </Button>
              )
            })}
          </div>
          <div className="flex min-w-0 items-center gap-2">
            <div className="relative min-w-0 flex-1">
              <Search
                className="pointer-events-none absolute end-3 top-1/2 size-3.5 -translate-y-1/2 text-[var(--app-icon-muted)]"
                aria-hidden="true"
              />
              <Input
                id="collaboration-overview-search"
                value={overviewSearch}
                onChange={(event) => setOverviewSearch(event.target.value)}
                placeholder="جست‌وجو در موضوع‌ها و کانال‌ها"
                aria-label="جست‌وجو در موضوع‌ها و کانال‌ها"
                className="h-10 rounded-xl border-[var(--app-divider)] bg-[var(--app-surface)] pe-9 text-xs"
              />
            </div>
            <Button
              type="button"
              variant={attentionOnly ? "default" : "outline"}
              size="sm"
              aria-pressed={attentionOnly}
              className={cn(
                "h-10 shrink-0 gap-1.5 rounded-xl px-3 text-[10px]",
                !attentionOnly &&
                  "border-[var(--app-divider)] bg-[var(--app-surface)]"
              )}
              onClick={() => setAttentionOnly((value) => !value)}
            >
              <SlidersHorizontal className="size-3.5" aria-hidden="true" />
              نیازمند توجه
              <span className="rounded-full bg-[var(--app-background)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--app-heading)] tabular-nums">
                {typeof today?.attentionCount === "number"
                  ? numberFormatter.format(today.attentionCount)
                  : "—"}
              </span>
            </Button>
          </div>
        </div>

        <CollaborationPulseCard
          data={overview.data}
          isLoading={overview.isLoading}
          isError={overview.isError}
          onRetry={() => void overview.refetch()}
        />

        <div className="grid min-w-0 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
          <div className="min-w-0">
            {topics.isLoading ? (
              <SurfaceCard className="p-4">
                <LoadingState rows={6} />
              </SurfaceCard>
            ) : topics.isError ? (
              <ErrorState
                title="دریافت موضوع‌ها ناموفق بود"
                description="لطفاً دوباره تلاش کنید."
                retryLabel="تلاش دوباره"
                onRetry={() => void topics.refetch()}
              />
            ) : (
              <CollaborationNavigation
                showControls={false}
                topics={overviewTopics}
                category={category}
                selectedChannelId=""
                searchValue={overviewSearch}
                onSearchChange={setOverviewSearch}
                questionChannelIds={questionChannelIds}
                channelSummaries={channelSummaries}
                onOpenFiles={handleOpenChannelFiles}
                canCreateChannel={canCreateChannel}
                canUpdateTopic={canUpdateTopic}
                canDeleteTopic={canDeleteTopic}
                canUpdateChannel={canUpdateChannel}
                canDeleteChannel={canDeleteChannel}
                onCategoryChange={handleCategoryChange}
                onSelectChannel={handleSelectChannel}
                onEditTopic={(topic) => setDialog({ mode: "topic", topic })}
                onArchiveTopic={archiveTopic}
                onCreateChannel={(topic) =>
                  setDialog({ mode: "channel", topic })
                }
                onEditChannel={(channel, topic) =>
                  setDialog({
                    mode: "channel",
                    channel,
                    topic,
                  })
                }
                onArchiveChannel={requestArchiveChannel}
              />
            )}
          </div>
          <aside className="flex min-w-0 flex-col gap-3 xl:sticky xl:top-4">
            <CollaborationAttentionPanel
              data={attention.data}
              isLoading={attention.isLoading}
              isError={attention.isError}
              onRetry={() => void attention.refetch()}
              onOpenItem={handleOpenAttentionItem}
            />
            <CollaborationAiPlaceholderCards />
          </aside>
        </div>
      </div>
    )
  }

  function renderFocus(channel: CollaborationChannel, topic: CollaborationTopic) {
    return (
      <div className="flex min-h-0 min-w-0 flex-col gap-3 h-[calc(100dvh-8.5rem)] min-h-[540px]">
        <SurfaceCard className="flex-none overflow-hidden">
          <div className="flex flex-wrap items-start justify-between gap-3 px-3 pt-3 sm:px-4">
            <div className="flex min-w-0 items-start gap-2.5">
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="mt-0.5 size-8 shrink-0 rounded-xl md:hidden"
                aria-label="همه کانال‌ها"
                title={`بازگشت به ${pageTitle}`}
                onClick={handleBackToOverview}
              >
                <ArrowRight className="size-4" aria-hidden="true" />
              </Button>
              <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl bg-[var(--app-primary-soft)] text-[var(--app-primary)]">
                {channel.visibility === "PRIVATE" ? (
                  <LockKeyhole className="size-4" aria-hidden="true" />
                ) : (
                  <Hash className="size-4" aria-hidden="true" />
                )}
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <h1
                    className="truncate text-base font-extrabold text-[var(--app-heading)] sm:text-lg"
                    title={channel.name}
                  >
                    {channel.name}
                  </h1>
                  {channel.visibility === "PRIVATE" ? (
                    <StatusBadge size="xs" tone="neutral" dot={false}>
                      خصوصی
                    </StatusBadge>
                  ) : null}
                  {channel.unreadCount > 0 ? (
                    <span className="rounded-full bg-[var(--app-primary-soft)] px-2 py-0.5 text-[10px] font-bold text-[var(--app-primary)] tabular-nums">
                      {numberFormatter.format(channel.unreadCount)} خوانده‌نشده
                    </span>
                  ) : null}
                </div>
                <p className="mt-0.5 line-clamp-1 text-[11px] text-[var(--app-text-secondary)]">
                  {topic.name}
                  {channel.description ? ` · ${channel.description}` : ""}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <CollaborationChannelSwitcher
                topics={topicList}
                selectedChannelId={channel.id}
                onSelectChannel={handleSelectChannel}
                onBackToOverview={handleBackToOverview}
                overviewLabel={pageTitle}
              />
              {membersPreview.length ? (
                <div className="hidden items-center sm:flex">
                  {membersPreview.slice(0, 4).map((member) => (
                    <IdentityAvatar
                      key={member.userId}
                      name={member.fullName}
                      mediaPath={`/users/${member.userId}/avatar`}
                      hasMedia={Boolean(member.avatarObjectKey)}
                      mediaVersion={member.avatarObjectKey}
                      className="-ms-2 size-7 rounded-full border-2 border-[var(--app-surface)] text-[9px] first:ms-0"
                    />
                  ))}
                </div>
              ) : null}
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 gap-1.5 rounded-xl px-2.5 text-[11px]"
                aria-expanded={isWide ? membersColumnVisible : membersSheetOpen}
                aria-controls="collaboration-members-panel"
                title={
                  onlineCount !== undefined
                    ? `${numberFormatter.format(onlineCount)} آنلاین`
                    : undefined
                }
                onClick={() => {
                  if (isWide) {
                    setMembersColumnVisible((value) => !value)
                  } else {
                    setMembersSheetOpen(true)
                  }
                }}
              >
                <UsersRound className="size-3.5" aria-hidden="true" />
                <span>اعضا ({numberFormatter.format(memberCount)})</span>
                {onlineCount !== undefined ? (
                  <span className="hidden text-[10px] font-normal text-[var(--app-text-secondary)] sm:inline">
                    · {numberFormatter.format(onlineCount)} آنلاین
                  </span>
                ) : null}
              </Button>
              {canUpdateChannel || canDeleteChannel ? (
                <DropdownMenu>
                  <DropdownMenuTrigger
                    render={
                      <Button
                        type="button"
                        variant="outline"
                        size="icon-sm"
                        className="size-8 rounded-xl"
                        aria-label="عملیات کانال"
                      />
                    }
                  >
                    <MoreHorizontal
                      className="size-4"
                      aria-hidden="true"
                    />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent
                    align="end"
                    dir="rtl"
                    className="min-w-44 rounded-xl"
                  >
                    {canUpdateChannel ? (
                      <DropdownMenuItem
                        className="text-xs"
                        onClick={() =>
                          setDialog({
                            mode: "channel",
                            channel,
                            topic,
                          })
                        }
                      >
                        <Pencil className="size-3.5" aria-hidden="true" />
                        ویرایش کانال
                      </DropdownMenuItem>
                    ) : null}
                    {canDeleteChannel ? (
                      <DropdownMenuItem
                        variant="destructive"
                        className="text-xs"
                        onClick={() => void requestArchiveChannel(channel)}
                      >
                        <Trash2 className="size-3.5" aria-hidden="true" />
                        بایگانی کانال
                      </DropdownMenuItem>
                    ) : null}
                  </DropdownMenuContent>
                </DropdownMenu>
              ) : null}
            </div>
          </div>

          <div
            role="tablist"
            aria-label="محتوای کانال"
            className="mt-2 flex w-full items-center gap-1 overflow-x-auto border-t border-[var(--app-divider)] px-2 sm:px-3"
          >
            {(
              [
                ["conversation", "گفتگو", MessageCircleMore],
                ["files", "فایل‌ها و لینک‌ها", Files],
              ] as const
            ).map(([value, label, Icon], index) => {
              const selectedTab = tab === value
              return (
                <Button
                  key={value}
                  type="button"
                  role="tab"
                  id={`collaboration-tab-${value}`}
                  aria-selected={selectedTab}
                  aria-label={label}
                  aria-controls={`collaboration-panel-${value}`}
                  tabIndex={selectedTab ? 0 : -1}
                  variant="ghost"
                  size="sm"
                  className={cn(
                    "h-9 shrink-0 gap-1.5 rounded-none border-b-2 px-2.5 text-[11px]",
                    selectedTab
                      ? "border-[var(--app-primary)] text-[var(--app-primary)] hover:bg-transparent"
                      : "border-transparent text-[var(--app-text-secondary)] hover:bg-[var(--app-background)] hover:text-[var(--app-heading)]"
                  )}
                  onClick={() => handleTabChange(value)}
                  onKeyDown={(
                    event: KeyboardEvent<HTMLButtonElement>
                  ) => {
                    if (
                      event.key !== "ArrowRight" &&
                      event.key !== "ArrowLeft" &&
                      event.key !== "Home" &&
                      event.key !== "End"
                    ) {
                      return
                    }
                    event.preventDefault()
                    const nextIndex =
                      event.key === "Home"
                        ? 0
                        : event.key === "End"
                          ? 1
                          : event.key === "ArrowRight"
                            ? (index - 1 + 2) % 2
                            : (index + 1) % 2
                    const nextValue =
                      nextIndex === 0 ? "conversation" : "files"
                    handleTabChange(nextValue)
                    document
                      .getElementById(`collaboration-tab-${nextValue}`)
                      ?.focus()
                  }}
                >
                  <Icon className="size-3.5" aria-hidden="true" />
                  {label}
                  {value === "conversation" && channel.unreadCount > 0 ? (
                    <span className="rounded-full bg-[var(--app-primary-soft)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--app-primary)] tabular-nums">
                      {numberFormatter.format(channel.unreadCount)}
                    </span>
                  ) : null}
                  {value === "files" &&
                  typeof filesCount === "number" ? (
                    <span className="rounded-full bg-[var(--app-background)] px-1.5 py-0.5 text-[10px] tabular-nums">
                      {numberFormatter.format(filesCount)}
                    </span>
                  ) : null}
                </Button>
              )
            })}
          </div>
        </SurfaceCard>

        <div
          className={cn(
            "grid min-h-0 min-w-0 flex-1 gap-4",
            isWide && membersColumnVisible && focusedChannel
              ? "2xl:grid-cols-[minmax(0,1fr)_290px]"
              : "grid-cols-1"
          )}
        >
          <div className="flex min-h-0 min-w-0 flex-col overflow-hidden">
            {tab === "conversation" ? (
              <div
                role="tabpanel"
                id="collaboration-panel-conversation"
                aria-labelledby="collaboration-tab-conversation"
                className="flex h-full min-h-0 flex-1 flex-col overflow-hidden"
              >
                <EntityConversationPanel
                  key={channel.id}
                  entityType="COLLABORATION_CHANNEL"
                  entityId={channel.id}
                  title={channel.name}
                  description={channel.description || `گفتگوی ${topic.name}`}
                  showStatus={false}
                  embedded
                  focusMessageId={focusMessageId}
                />
              </div>
            ) : (
              <div
                role="tabpanel"
                id="collaboration-panel-files"
                aria-labelledby="collaboration-tab-files"
                className="app-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain p-0 sm:p-1"
              >
                <ArtifactPanel
                  key={channel.id}
                  entityType="COLLABORATION_CHANNEL"
                  entityId={channel.id}
                  title="فایل‌ها و لینک‌های کانال"
                  emptyTitle="هنوز فایل یا لینکی برای این کانال ثبت نشده است"
                  emptyDescription="برای اشتراک مستندات، فایل بارگذاری کنید یا یک مرجع خارجی اضافه کنید."
                />
              </div>
            )}
          </div>

          {isWide && membersColumnVisible && focusedChannel ? (
            <aside
              id="collaboration-members-panel"
              className="hidden min-h-0 2xl:flex 2xl:flex-col"
            >
              <CollaborationMembersPanel
                key={channel.id}
                channelId={channel.id}
                canManage={canManageMembers}
                currentUserId={user?.id}
                className="h-full"
              />
            </aside>
          ) : null}
        </div>
      </div>
    )
  }

  return (
    <EntityListPage className="collaboration-page min-w-0">
      {focusedChannel && focusedTopic
        ? renderFocus(focusedChannel, focusedTopic)
        : renderOverview()}

      <Sheet
        open={!isWide && membersSheetOpen}
        onOpenChange={setMembersSheetOpen}
      >
        <SheetContent
          side="left"
          dir="rtl"
          className="w-[min(360px,94vw)] gap-0 border-0 bg-[var(--app-background)] p-0 shadow-[var(--app-shadow-elevated)] sm:max-w-sm"
        >
          <SheetHeader className="sr-only">
            <SheetTitle>اعضای کانال</SheetTitle>
            <SheetDescription>
              فهرست اعضای کانال و وضعیت حضور آن‌ها
            </SheetDescription>
          </SheetHeader>
          {!isWide && membersSheetOpen && focusedChannelId ? (
            <div className="min-h-0 flex-1 overflow-hidden p-2">
              <CollaborationMembersPanel
                key={focusedChannelId}
                channelId={focusedChannelId}
                canManage={canManageMembers}
                currentUserId={user?.id}
                className="h-full border-0 shadow-none"
              />
            </div>
          ) : null}
        </SheetContent>
      </Sheet>

      <ChannelArchiveConfirmDialog
        channel={archiveChannelTarget}
        pending={mutations.archiveChannel.isPending}
        onClose={() => {
          if (!mutations.archiveChannel.isPending) {
            setArchiveChannelTarget(null)
          }
        }}
        onConfirm={confirmArchiveChannel}
      />

      <ArchivedChannelsDialog
        open={archivedOpen}
        category={lockedCategory}
        onClose={() => setArchivedOpen(false)}
      />

      <CollaborationEntityDialog
        key={
          dialog
            ? `${dialog.mode}:${dialog.channel?.id ?? dialog.topic?.id ?? "new"}`
            : "closed"
        }
        open={Boolean(dialog)}
        mode={dialog?.mode ?? "topic"}
        initial={
          dialog?.mode === "topic" && dialog.topic
            ? {
                name: dialog.topic.name,
                description: dialog.topic.description ?? undefined,
                category: dialog.topic.category,
              }
            : dialog?.channel
              ? {
                  name: dialog.channel.name,
                  description: dialog.channel.description ?? undefined,
                  visibility: dialog.channel.visibility,
                  topicId: dialog.topic?.id ?? dialog.channel.topicId,
                }
              : undefined
        }
        defaultTopicId={dialog?.topic?.id}
        lockedCategory={lockedCategory}
        topicOptions={topicOptions}
        pending={
          mutations.createTopic.isPending ||
          mutations.updateTopic.isPending ||
          mutations.createChannel.isPending ||
          mutations.updateChannel.isPending
        }
        onClose={() => setDialog(null)}
        onSubmit={(value) => void submit(value)}
      />
    </EntityListPage>
  )
}

export function TechnicalCollaborationPage() {
  return <CollaborationPage variant="technical" />
}
