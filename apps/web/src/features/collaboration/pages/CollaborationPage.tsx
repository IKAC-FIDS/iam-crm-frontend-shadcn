import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react"
import {
  ArrowRight,
  Files,
  Hash,
  LockKeyhole,
  MessageCircleMore,
  Plus,
  UsersRound,
} from "lucide-react"
import { useSearchParams } from "react-router-dom"
import { toast } from "sonner"

import { Button } from "@workspace/ui/components/button"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@workspace/ui/components/sheet"
import { cn } from "@workspace/ui/lib/utils"

import { EmptyState } from "@/components/shared/EmptyState"
import { EntityListPage } from "@/components/shared/EntityListPage"
import { ErrorState } from "@/components/shared/ErrorState"
import { LoadingState } from "@/components/shared/LoadingState"
import { StatusBadge } from "@/components/shared/StatusBadge"
import { SurfaceCard } from "@/components/shared/SurfaceCard"
import { ArtifactPanel } from "@/features/artifacts/components/ArtifactPanel"
import { EntityConversationPanel } from "@/features/conversations/components/EntityConversationPanel"
import { getApiErrorMessage } from "@/lib/apiResponse"
import { useAuthStore } from "@/store/authStore"

import {
  CollaborationEntityDialog,
  type CollaborationDialogValue,
} from "../components/CollaborationEntityDialog"
import { CollaborationMembersPanel } from "../components/CollaborationMembersPanel"
import { CollaborationNavigation } from "../components/CollaborationNavigation"
import {
  useCollaborationMutations,
  useCollaborationTopics,
  usePresenceHeartbeat,
} from "../hooks/useCollaboration"
import type {
  CollaborationChannel,
  CollaborationTopic,
  CollaborationTopicCategory,
} from "../types/collaboration.types"
import {
  firstChannelInCategory,
  getCollaborationCategoryStats,
  getCollaborationOverviewStats,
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

export function CollaborationPage() {
  usePresenceHeartbeat()
  const user = useAuthStore((state) => state.user)
  const permissions = user?.permissions
  const [searchParams, setSearchParams] = useSearchParams()
  const topics = useCollaborationTopics()
  const mutations = useCollaborationMutations()
  const isMobile = useMediaQuery("(max-width: 767px)")
  const isWide = useMediaQuery("(min-width: 1536px)")
  const [dialog, setDialog] = useState<DialogState>(null)
  const [membersSheetOpen, setMembersSheetOpen] = useState(false)
  const [membersColumnVisible, setMembersColumnVisible] = useState(true)
  const joinRequestedRef = useRef<Set<string>>(new Set())

  const topicList = useMemo(() => topics.data?.data ?? [], [topics.data])
  const selectedState = useMemo(
    () => resolveCollaborationSelection(topicList, searchParams),
    [searchParams, topicList]
  )
  const {
    category,
    selected,
    tab,
    requestedChannelId,
  } = selectedState
  const selectedChannelId = selected?.channel.id ?? ""
  const selectedChannel = selected?.channel
  const selectedTopic = selected?.topic
  const mobileListView = isMobile && !requestedChannelId

  const categoryStats = useMemo(
    () => getCollaborationCategoryStats(topicList),
    [topicList]
  )
  const overview = useMemo(
    () =>
      getCollaborationOverviewStats(
        topicList,
        topics.data?.totalUnreadCount
      ),
    [topicList, topics.data?.totalUnreadCount]
  )

  const canCreateTopic = has(permissions, "collaboration:topic:create")
  const canCreateChannel = has(permissions, "collaboration:channel:create")
  const canUpdateTopic = has(permissions, "collaboration:topic:update")
  const canDeleteTopic = has(permissions, "collaboration:topic:delete")
  const canUpdateChannel = has(permissions, "collaboration:channel:update")
  const canDeleteChannel = has(permissions, "collaboration:channel:delete")
  const canManageMembers =
    has(permissions, "collaboration:member:manage") &&
    Boolean(selectedChannelId)

  function updateParams(patch: {
    category?: CollaborationTopicCategory
    channel?: string
    tab?: CollaborationChannelView
  }) {
    const next = new URLSearchParams(searchParams)
    if (patch.category !== undefined) next.set("category", patch.category)
    if (patch.channel !== undefined) {
      if (patch.channel) next.set("channel", patch.channel)
      else next.delete("channel")
    }
    if (patch.tab !== undefined) next.set("tab", patch.tab)
    setSearchParams(next)
  }

  function handleCategoryChange(nextCategory: CollaborationTopicCategory) {
    const currentBelongs = topicList.some(
      (topic) =>
        topic.category === nextCategory &&
        topic.channels.some(
          (channel) => channel.id === selectedChannelId
        )
    )
    const targetChannel = currentBelongs
      ? selectedChannelId
      : (firstChannelInCategory(topicList, nextCategory)?.channel.id ?? "")
    if (isMobile && !requestedChannelId) {
      updateParams({ category: nextCategory, channel: "" })
      return
    }
    updateParams({ category: nextCategory, channel: targetChannel })
  }

  function handleSelectChannel(
    channel: CollaborationChannel,
    topic: CollaborationTopic
  ) {
    updateParams({
      category: topic.category,
      channel: channel.id,
      tab: "conversation",
    })
  }

  function handleTabChange(nextTab: CollaborationChannelView) {
    updateParams({ tab: nextTab })
  }

  // Public channels require an explicit join call; fire it once per channel in
  // the background without blocking opening the conversation.
  useEffect(() => {
    if (!selectedChannel || mobileListView) return
    if (
      selectedChannel.visibility !== "PUBLIC" ||
      selectedChannel.isMember ||
      joinRequestedRef.current.has(selectedChannel.id)
    ) {
      return
    }
    joinRequestedRef.current.add(selectedChannel.id)
    const joinMutation = mutations.joinChannel
    if (!joinMutation?.mutateAsync) return
    void joinMutation
      .mutateAsync(selectedChannel.id)
      .catch((error: unknown) => {
        toast.error(
          getApiErrorMessage(error, "عضویت در کانال انجام نشد.")
        )
      })
  }, [mobileListView, mutations.joinChannel, selectedChannel])

  async function submit(value: CollaborationDialogValue) {
    if (!dialog) return
    try {
      if (dialog.mode === "topic") {
        if (dialog.topic)
          await mutations.updateTopic.mutateAsync({
            id: dialog.topic.id,
            name: value.name,
            description: value.description,
            category: value.category,
          })
        else {
          const created = await mutations.createTopic.mutateAsync({
            name: value.name,
            description: value.description,
            category: value.category ?? category,
          })
          const createdChannelId = created.channels?.[0]?.id
          if (createdChannelId) {
            updateParams({
              category: created.category ?? category,
              channel: createdChannelId,
            })
          }
        }
      } else if (dialog.channel)
        await mutations.updateChannel.mutateAsync({
          id: dialog.channel.id,
          name: value.name,
          description: value.description,
          visibility: value.visibility,
        })
      else if (dialog.topic) {
        const created = await mutations.createChannel.mutateAsync({
          topicId: dialog.topic.id,
          name: value.name,
          description: value.description,
          visibility: value.visibility ?? "PUBLIC",
        })
        updateParams({
          category: dialog.topic.category,
          channel: created.id,
        })
      }
      toast.success("تغییرات مرکز همکاری ذخیره شد")
      setDialog(null)
    } catch (error) {
      toast.error(getApiErrorMessage(error, "ذخیره تغییرات انجام نشد"))
    }
  }

  async function archiveTopic(topic: CollaborationTopic) {
    await mutations.archiveTopic.mutateAsync(topic.id)
    toast.success("موضوع بایگانی شد")
  }

  async function archiveChannel(channel: CollaborationChannel) {
    await mutations.archiveChannel.mutateAsync(channel.id)
    toast.success("کانال بایگانی شد")
  }

  const statValue = (value: number, ready: boolean) =>
    ready ? numberFormatter.format(value) : "—"

  return (
    <EntityListPage className="collaboration-page min-w-0">
      <SurfaceCard className="dashboard-reveal p-3 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[var(--app-primary-soft)] text-[var(--app-primary)]">
              <MessageCircleMore className="size-4.5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg leading-6 font-extrabold tracking-tight text-[var(--app-heading)] sm:text-xl">
                  مرکز همکاری
                </h1>
                <StatusBadge size="xs" tone="primary" dot={false}>
                  همکاری سازمانی
                </StatusBadge>
              </div>
              <p className="mt-0.5 line-clamp-1 text-[11px] text-[var(--app-text-secondary)]">
                موضوع‌ها، کانال‌ها و گفتگوهای تیم فروش در یک فضای متمرکز
              </p>
            </div>
          </div>
          {canCreateTopic ? (
            <Button
              type="button"
              className="h-9 gap-1.5 rounded-[10px] px-3 text-xs"
              onClick={() => setDialog({ mode: "topic" })}
            >
              <Plus className="size-4" aria-hidden="true" />
              ایجاد موضوع
            </Button>
          ) : null}
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1 border-t border-[var(--app-divider)] pt-2 text-[11px] text-[var(--app-text-secondary)]">
          <span>
            موضوع‌ها:{" "}
            <strong className="font-bold text-[var(--app-heading)] tabular-nums">
              {statValue(overview.topicCount, Boolean(topics.data))}
            </strong>
          </span>
          <span>
            کانال‌ها:{" "}
            <strong className="font-bold text-[var(--app-heading)] tabular-nums">
              {statValue(overview.channelCount, Boolean(topics.data))}
            </strong>
          </span>
          <span>
            پیام‌های خوانده‌نشده:{" "}
            <strong className="font-bold text-[var(--app-primary)] tabular-nums">
              {statValue(overview.unreadCount, Boolean(topics.data))}
            </strong>
          </span>
          <span className="ms-auto hidden sm:inline">
            {category === "TENDER" ? "مناقصات" : "داخلی"}:{" "}
            {numberFormatter.format(
              categoryStats[category].topicCount
            )}{" "}
            موضوع ·{" "}
            {numberFormatter.format(
              categoryStats[category].channelCount
            )}{" "}
            کانال
          </span>
        </div>
      </SurfaceCard>

      {topics.isLoading ? (
        <div className="grid min-w-0 gap-4 md:h-[calc(100dvh-16.5rem)] md:min-h-[520px] md:grid-cols-[300px_minmax(0,1fr)]">
          <SurfaceCard className="flex flex-col gap-3 p-3">
            <div className="h-9 animate-pulse rounded-lg bg-[var(--secondary)]/60 motion-reduce:animate-none" />
            <LoadingState rows={6} />
          </SurfaceCard>
          <SurfaceCard className="flex flex-col p-4">
            <LoadingState rows={6} />
          </SurfaceCard>
        </div>
      ) : topics.isError ? (
        <div className="grid min-w-0 gap-4 md:grid-cols-[300px_minmax(0,1fr)]">
          <ErrorState
            title="دریافت موضوع‌ها ناموفق بود"
            description="لطفاً دوباره تلاش کنید."
            retryLabel="تلاش دوباره"
            onRetry={() => void topics.refetch()}
          />
          <SurfaceCard className="grid min-h-64 place-items-center p-6 text-center text-xs text-[var(--app-text-secondary)]">
            برای مشاهده گفتگو ابتدا موضوع‌ها را بارگذاری کنید.
          </SurfaceCard>
        </div>
      ) : (
        <div
          className={cn(
            "grid min-w-0 gap-4 md:h-[calc(100dvh-16.5rem)] md:min-h-[520px]",
            isWide && membersColumnVisible && selected
              ? "2xl:grid-cols-[300px_minmax(0,1fr)_290px]"
              : "2xl:grid-cols-[300px_minmax(0,1fr)]"
          )}
        >
          <CollaborationNavigation
            className={cn(
              "h-[calc(100dvh-17rem)] min-h-[420px] md:h-full",
              mobileListView
                ? "flex md:flex"
                : "hidden md:flex"
            )}
            topics={topicList}
            category={category}
            selectedChannelId={selectedChannelId}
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
            onEditChannel={(channel) =>
              setDialog({
                mode: "channel",
                channel,
                topic: selectedTopic,
              })
            }
            onArchiveChannel={archiveChannel}
          />

          <section
            className={cn(
              "min-h-0 min-w-0 flex-col",
              mobileListView ? "hidden md:flex" : "flex"
            )}
          >
            {selected && selectedTopic ? (
              <SurfaceCard className="flex h-[calc(100dvh-17rem)] min-h-[380px] min-w-0 flex-col overflow-hidden md:h-full">
                <header className="flex-none border-b border-[var(--app-divider)] px-3 pt-3 pb-2 sm:px-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex min-w-0 items-start gap-2">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        className="mt-0.5 size-8 shrink-0 rounded-lg md:hidden"
                        aria-label="همه کانال‌ها"
                        title="بازگشت به فهرست کانال‌ها"
                        onClick={() =>
                          updateParams({ channel: "" })
                        }
                      >
                        <ArrowRight
                          className="size-4"
                          aria-hidden="true"
                        />
                      </Button>
                      <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg bg-[var(--app-primary-soft)] text-[var(--app-primary)]">
                        {selectedChannel?.visibility === "PRIVATE" ? (
                          <LockKeyhole
                            className="size-4"
                            aria-hidden="true"
                          />
                        ) : (
                          <Hash className="size-4" aria-hidden="true" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <h2
                            className="truncate text-sm font-bold text-[var(--app-heading)]"
                            title={selectedChannel?.name}
                          >
                            {selectedChannel?.name}
                          </h2>
                          {selectedChannel?.visibility === "PRIVATE" ? (
                            <StatusBadge size="xs" tone="neutral" dot={false}>
                              خصوصی
                            </StatusBadge>
                          ) : null}
                          {(selectedChannel?.unreadCount ?? 0) > 0 ? (
                            <StatusBadge size="xs" tone="info">
                              {numberFormatter.format(
                                selectedChannel?.unreadCount ?? 0
                              )}{" "}
                              خوانده‌نشده
                            </StatusBadge>
                          ) : null}
                        </div>
                        <p className="mt-0.5 line-clamp-1 text-[11px] text-[var(--app-text-secondary)]">
                          {selectedTopic.name}
                          {selectedChannel?.description
                            ? ` · ${selectedChannel.description}`
                            : ""}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-8 gap-1 rounded-lg px-2 text-[11px]"
                        aria-expanded={
                          isWide
                            ? membersColumnVisible
                            : membersSheetOpen
                        }
                        aria-controls="collaboration-members-panel"
                        onClick={() => {
                          if (isWide) {
                            setMembersColumnVisible((value) => !value)
                          } else {
                            setMembersSheetOpen(true)
                          }
                        }}
                      >
                        <UsersRound
                          className="size-3.5"
                          aria-hidden="true"
                        />
                        اعضا (
                        {numberFormatter.format(
                          selectedChannel?.memberCount ?? 0
                        )}
                        )
                      </Button>
                    </div>
                  </div>

                  <div
                    role="tablist"
                    aria-label="محتوای کانال"
                    className="mt-2 flex w-fit max-w-full items-center gap-0.5 overflow-x-auto rounded-lg border border-[var(--app-divider)] bg-[var(--app-background)] p-0.5"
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
                          aria-controls={`collaboration-panel-${value}`}
                          tabIndex={selectedTab ? 0 : -1}
                          variant="ghost"
                          size="sm"
                          className={cn(
                            "h-7 shrink-0 gap-1 rounded-md px-2 text-[11px]",
                            selectedTab
                              ? "bg-[var(--app-surface)] text-[var(--app-primary)] shadow-[var(--app-shadow-card)] hover:bg-[var(--app-surface)]"
                              : "text-[var(--app-text-secondary)] hover:bg-[var(--app-background)] hover:text-[var(--app-heading)]"
                          )}
                          onClick={() => handleTabChange(value)}
                          onKeyDown={(event: KeyboardEvent<HTMLButtonElement>) => {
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
                              .getElementById(
                                `collaboration-tab-${nextValue}`
                              )
                              ?.focus()
                          }}
                        >
                          <Icon
                            className="size-3.5"
                            aria-hidden="true"
                          />
                          {label}
                        </Button>
                      )
                    })}
                  </div>
                </header>

                <div className="min-h-0 flex-1 overflow-hidden">
                  {tab === "conversation" ? (
                    <div
                      role="tabpanel"
                      id="collaboration-panel-conversation"
                      aria-labelledby="collaboration-tab-conversation"
                      className="h-full min-h-0"
                    >
                      <EntityConversationPanel
                        key={selectedChannelId}
                        entityType="COLLABORATION_CHANNEL"
                        entityId={selectedChannelId}
                        title={selectedChannel?.name}
                        description={
                          selectedChannel?.description ||
                          `گفتگوی ${selectedTopic.name}`
                        }
                        showStatus={false}
                        embedded
                      />
                    </div>
                  ) : (
                    <div
                      role="tabpanel"
                      id="collaboration-panel-files"
                      aria-labelledby="collaboration-tab-files"
                      className="h-full min-h-0 overflow-y-auto p-3"
                    >
                      <ArtifactPanel
                        key={selectedChannelId}
                        entityType="COLLABORATION_CHANNEL"
                        entityId={selectedChannelId}
                        title="فایل‌ها و لینک‌ها"
                        emptyTitle="هنوز فایل یا لینکی برای این کانال ثبت نشده است"
                        emptyDescription="برای اشتراک مستندات، فایل بارگذاری کنید یا یک مرجع خارجی اضافه کنید."
                      />
                    </div>
                  )}
                </div>
              </SurfaceCard>
            ) : (
              <SurfaceCard className="grid min-h-[380px] flex-1 place-items-center p-6 text-center md:h-full">
                <EmptyState
                  icon={MessageCircleMore}
                  title="یک کانال را انتخاب کنید"
                  description="برای آغاز گفتگو، از فهرست کانال‌ها انتخاب کنید."
                  action={
                    canCreateChannel && topicList[0] ? (
                      <Button
                        type="button"
                        size="sm"
                        className="rounded-lg text-xs"
                        onClick={() =>
                          setDialog({
                            mode: "channel",
                            topic: topicList[0],
                          })
                        }
                      >
                        <Plus className="size-4" aria-hidden="true" />
                        ایجاد کانال
                      </Button>
                    ) : undefined
                  }
                />
              </SurfaceCard>
            )}
          </section>

          {isWide && membersColumnVisible && selected ? (
            <aside
              id="collaboration-members-panel"
              className="hidden min-h-0 2xl:flex 2xl:flex-col"
            >
              <CollaborationMembersPanel
                key={selectedChannelId}
                channelId={selectedChannelId}
                canManage={canManageMembers}
                currentUserId={user?.id}
                className="h-full"
              />
            </aside>
          ) : null}
        </div>
      )}

      <Sheet
        open={!isWide && membersSheetOpen}
        onOpenChange={setMembersSheetOpen}
      >
        <SheetContent
          side="left"
          dir="rtl"
          className="w-[min(340px,92vw)] gap-0 p-0 sm:max-w-sm"
        >
          <SheetHeader className="sr-only">
            <SheetTitle>اعضای کانال</SheetTitle>
            <SheetDescription>
              فهرست اعضای کانال و وضعیت حضور آن‌ها
            </SheetDescription>
          </SheetHeader>
          {!isWide && membersSheetOpen && selected ? (
            <div className="min-h-0 flex-1 overflow-hidden p-2">
              <CollaborationMembersPanel
                key={selectedChannelId}
                channelId={selectedChannelId}
                canManage={canManageMembers}
                currentUserId={user?.id}
                className="h-full border-0 shadow-none"
              />
            </div>
          ) : null}
        </SheetContent>
      </Sheet>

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
                }
              : undefined
        }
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
