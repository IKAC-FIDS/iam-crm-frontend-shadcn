import { useMemo, useState, type KeyboardEvent as ReactKeyboardEvent } from "react"
import type { LucideIcon } from "lucide-react"
import {
  Building2,
  ChevronDown,
  ChevronLeft,
  Files,
  Hash,
  LockKeyhole,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  Trash2,
  UsersRound,
  X,
} from "lucide-react"
import { Button } from "@workspace/ui/components/button"
import { Input } from "@workspace/ui/components/input"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@workspace/ui/components/dropdown-menu"
import { cn } from "@workspace/ui/lib/utils"
import { toast } from "sonner"

import { ConfirmDialog } from "@/components/shared/ConfirmDialog"
import { IdentityAvatar } from "@/components/shared/IdentityAvatar"
import { StatusBadge } from "@/components/shared/StatusBadge"
import { getApiErrorMessage } from "@/lib/apiResponse"
import type {
  CollaborationChannel,
  CollaborationChannelSummary,
  CollaborationTopic,
  CollaborationTopicCategory,
} from "../types/collaboration.types"
import {
  COLLABORATION_CATEGORY_LABELS,
  filterCollaborationTopics,
  formatChannelLastMessageTime,
  type CategoryStats,
} from "../utils/collaborationModel"

const numberFormatter = new Intl.NumberFormat("fa-IR", {
  maximumFractionDigits: 0,
})

type RowAction = {
  id: string
  label: string
  icon: LucideIcon
  onAction: () => void | Promise<unknown>
  danger?: boolean
  confirmation?: { title: string; description: string }
}

function RowActionMenu({ actions }: { actions: RowAction[] }) {
  const [confirmAction, setConfirmAction] = useState<RowAction | null>(null)
  const [pending, setPending] = useState(false)

  async function run(action: RowAction) {
    setPending(true)
    try {
      await action.onAction()
      setConfirmAction(null)
    } catch (error) {
      toast.error(getApiErrorMessage(error, "عملیات انجام نشد."))
    } finally {
      setPending(false)
    }
  }

  if (!actions.length) return null

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className="size-7 rounded-lg"
              aria-label="عملیات بیشتر"
              disabled={pending}
            />
          }
        >
          <MoreHorizontal className="size-3.5" aria-hidden="true" />
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          dir="rtl"
          className="min-w-40 rounded-xl"
        >
          {actions.map((action) => {
            const Icon = action.icon
            return (
              <DropdownMenuItem
                key={action.id}
                className="text-xs"
                variant={action.danger ? "destructive" : "default"}
                onClick={() => {
                  if (action.confirmation) setConfirmAction(action)
                  else void run(action)
                }}
              >
                <Icon className="size-3.5" aria-hidden="true" />
                {action.label}
              </DropdownMenuItem>
            )
          })}
        </DropdownMenuContent>
      </DropdownMenu>
      <ConfirmDialog
        open={Boolean(confirmAction)}
        onOpenChange={(open) => {
          if (!open && !pending) setConfirmAction(null)
        }}
        title={confirmAction?.confirmation?.title ?? ""}
        description={confirmAction?.confirmation?.description}
        confirmLabel={confirmAction?.label}
        tone={confirmAction?.danger ? "danger" : "primary"}
        isPending={pending}
        onConfirm={() => {
          if (confirmAction) return run(confirmAction)
        }}
      />
    </>
  )
}

function ChannelPreview({
  channel,
}: {
  channel: CollaborationChannel
}) {
  const message = channel.lastMessage
  if (!message) {
    return (
      <span className="mt-0.5 block truncate text-[11px] text-[var(--app-text-secondary)]">
        هنوز پیامی ثبت نشده است
      </span>
    )
  }
  const sender =
    message.senderType === "ASSISTANT"
      ? "دستیار CRM"
      : message.author?.fullName || "کاربر"
  return (
    <span className="mt-0.5 flex min-w-0 items-center gap-1.5 text-[11px] text-[var(--app-text-secondary)]">
      <span className="min-w-0 flex-1 truncate" title={message.preview}>
        <span className="font-medium text-[var(--app-heading)]">
          {sender}:
        </span>{" "}
        {message.preview}
      </span>
      <span className="shrink-0 text-[10px] tabular-nums">
        {formatChannelLastMessageTime(message.createdAt)}
      </span>
    </span>
  )
}

function ChannelRow({
  channel,
  topic,
  selected,
  needsAnswer,
  summary,
  canUpdateChannel,
  canDeleteChannel,
  onSelectChannel,
  onEditChannel,
  onArchiveChannel,
  onOpenFiles,
}: {
  channel: CollaborationChannel
  topic: CollaborationTopic
  selected: boolean
  needsAnswer: boolean
  summary?: CollaborationChannelSummary
  canUpdateChannel: boolean
  canDeleteChannel: boolean
  onSelectChannel: (
    channel: CollaborationChannel,
    topic: CollaborationTopic
  ) => void
  onEditChannel: (channel: CollaborationChannel, topic: CollaborationTopic) => void
  onArchiveChannel: (channel: CollaborationChannel) => Promise<unknown>
  onOpenFiles?: (channel: CollaborationChannel, topic: CollaborationTopic) => void
}) {
  const channelActions: RowAction[] = []
  if (canUpdateChannel) {
    channelActions.push({
      id: "edit",
      label: "ویرایش کانال",
      icon: Pencil,
      onAction: () => onEditChannel(channel, topic),
    })
  }
  if (canDeleteChannel) {
    channelActions.push({
      id: "archive",
      label: "بایگانی کانال",
      icon: Trash2,
      danger: true,
      onAction: () => onArchiveChannel(channel),
    })
  }
  const previewMembers = summary?.membersPreview.slice(0, 4) ?? []
  const memberCount = summary?.memberCount ?? channel.memberCount ?? 0
  const hasOpenQuestion =
    needsAnswer || (summary?.openQuestionCount ?? 0) > 0
  const fileCount = summary?.artifactCounts.total

  return (
    <div
      className={cn(
        "collab-message group flex items-start rounded-xl border border-s-[3px] transition-colors",
        hasOpenQuestion
          ? "border-s-[var(--warning)] border-y-[var(--app-divider)] border-e-[var(--app-divider)] bg-[var(--warning-light)]/20"
          : channel.unreadCount > 0
            ? "border-s-[var(--app-primary)] border-y-[var(--app-divider)] border-e-[var(--app-divider)] bg-[var(--app-primary-soft)]/25"
            : "border-s-transparent border-y-[var(--app-divider)] border-e-[var(--app-divider)] bg-[var(--app-surface)]",
        selected
          ? "border-s-[var(--app-primary)] bg-[var(--app-primary-soft)]/50"
          : "hover:border-s-[var(--app-primary)]/50 hover:bg-[var(--app-background)]/60"
      )}
    >
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={() => onSelectChannel(channel, topic)}
        aria-current={selected ? "page" : undefined}
        className="h-auto min-w-0 flex-1 items-start justify-start gap-2.5 whitespace-normal rounded-xl px-2.5 py-2.5 text-start font-normal hover:bg-transparent"
      >
        <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-xl border border-[var(--app-divider)] bg-[var(--app-background)] text-[var(--app-text-secondary)]">
          {channel.visibility === "PRIVATE" ? (
            <LockKeyhole className="size-4" aria-hidden="true" />
          ) : (
            <Hash className="size-4" aria-hidden="true" />
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex min-w-0 flex-wrap items-center gap-1.5">
            <span
              className="min-w-0 max-w-full flex-1 truncate text-[13px] font-bold text-[var(--app-heading)]"
              title={channel.name}
            >
              {channel.name}
            </span>
            {hasOpenQuestion ? (
              <StatusBadge size="xs" tone="warning" dot={false}>
                نیازمند پاسخ
              </StatusBadge>
            ) : null}
            {channel.unreadCount > 0 ? (
              <span
                className="shrink-0 rounded-full bg-[var(--app-primary)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--app-on-primary)] tabular-nums"
                aria-label={`${channel.unreadCount} پیام خوانده‌نشده`}
              >
                {numberFormatter.format(channel.unreadCount)}
              </span>
            ) : null}
          </span>
          <ChannelPreview channel={channel} />
          <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] text-[var(--app-text-secondary)]">
            <span className="inline-flex items-center gap-1.5">
              {previewMembers.length ? (
                <span className="flex items-center [&>*+*]:-ms-1.5">
                  {previewMembers.map((member) => (
                    <IdentityAvatar
                      key={member.userId}
                      name={member.fullName}
                      mediaPath={`/users/${member.userId}/avatar`}
                      hasMedia={Boolean(member.avatarObjectKey)}
                      mediaVersion={member.avatarObjectKey}
                      className="size-5 rounded-full border border-[var(--app-surface)] text-[8px] ring-1 ring-[var(--app-divider)]"
                    />
                  ))}
                </span>
              ) : (
                <UsersRound className="size-3" aria-hidden="true" />
              )}
              <span className="tabular-nums">
                {numberFormatter.format(memberCount)} عضو
              </span>
            </span>
            {summary && summary.onlineCount > 0 ? (
              <span className="inline-flex items-center gap-1 tabular-nums">
                <span
                  className="size-1.5 rounded-full bg-[var(--success)]"
                  aria-hidden="true"
                />
                {numberFormatter.format(summary.onlineCount)} آنلاین
              </span>
            ) : null}
            {summary && summary.messageCount > 0 ? (
              <span className="tabular-nums">
                {numberFormatter.format(summary.messageCount)} پیام
              </span>
            ) : null}
            {!channel.isMember &&
            channel.visibility === "PUBLIC" ? (
              <span className="rounded-full border border-[var(--app-divider)] bg-[var(--app-background)] px-1.5 py-0.5">
                عضویت خودکار
              </span>
            ) : null}
          </span>
        </span>
      </Button>
      <div className="flex shrink-0 items-center gap-1 pe-1 pt-1.5">
        {onOpenFiles ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 gap-1.5 rounded-xl px-2.5 text-[10px]"
            aria-label={`فایل‌های کانال ${channel.name}`}
            title="فایل‌ها و لینک‌ها"
            onClick={() => onOpenFiles(channel, topic)}
          >
            <Files className="size-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">فایل‌ها</span>
            {fileCount != null ? (
              <span className="rounded-full bg-[var(--app-background)] px-1.5 py-0.5 text-[10px] tabular-nums">
                {numberFormatter.format(fileCount)}
              </span>
            ) : null}
          </Button>
        ) : null}
        <div className="collab-hover-actions">
          <RowActionMenu actions={channelActions} />
        </div>
      </div>
    </div>
  )
}

export function CollaborationNavigation({
  topics,
  category,
  categoryStats,
  totalTopicCount,
  selectedChannelId,
  canCreateChannel,
  canUpdateTopic,
  canDeleteTopic,
  canUpdateChannel,
  canDeleteChannel,
  onCategoryChange,
  onSelectChannel,
  onEditTopic,
  onArchiveTopic,
  onCreateChannel,
  onEditChannel,
  onArchiveChannel,
  showControls = true,
  searchValue,
  onSearchChange,
  questionChannelIds,
  channelSummaries,
  onOpenFiles,
  className,
}: {
  topics: CollaborationTopic[]
  category: CollaborationTopicCategory
  categoryStats?: Partial<Record<CollaborationTopicCategory, CategoryStats>>
  totalTopicCount?: number
  selectedChannelId: string
  canCreateChannel: boolean
  canUpdateTopic: boolean
  canDeleteTopic: boolean
  canUpdateChannel: boolean
  canDeleteChannel: boolean
  onCategoryChange: (category: CollaborationTopicCategory) => void
  onSelectChannel: (
    channel: CollaborationChannel,
    topic: CollaborationTopic
  ) => void
  onEditTopic: (topic: CollaborationTopic) => void
  onArchiveTopic: (topic: CollaborationTopic) => Promise<unknown>
  onCreateChannel: (topic: CollaborationTopic) => void
  onEditChannel: (channel: CollaborationChannel, topic: CollaborationTopic) => void
  onArchiveChannel: (channel: CollaborationChannel) => Promise<unknown>
  showControls?: boolean
  searchValue?: string
  onSearchChange?: (value: string) => void
  questionChannelIds?: ReadonlySet<string>
  channelSummaries?: Record<string, CollaborationChannelSummary | undefined>
  onOpenFiles?: (channel: CollaborationChannel, topic: CollaborationTopic) => void
  className?: string
}) {
  const [internalSearch, setInternalSearch] = useState("")
  const search = searchValue ?? internalSearch
  const setSearch = onSearchChange ?? setInternalSearch
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set())
  const filteredTopics = useMemo(
    () => filterCollaborationTopics(topics, category, search),
    [category, search, topics]
  )
  const tabs = [
    { value: "TENDER" as const, label: COLLABORATION_CATEGORY_LABELS.TENDER },
    { value: "INTERNAL" as const, label: COLLABORATION_CATEGORY_LABELS.INTERNAL },
  ]

  function toggleTopic(id: string) {
    setCollapsed((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function handleTabKeyDown(
    event: ReactKeyboardEvent<HTMLButtonElement>,
    index: number
  ) {
    if (
      event.key !== "ArrowRight" &&
      event.key !== "ArrowLeft" &&
      event.key !== "Home" &&
      event.key !== "End"
    ) {
      return
    }
    event.preventDefault()
    const direction = event.key === "ArrowRight" ? -1 : 1
    const next =
      event.key === "Home"
        ? tabs[0]
        : event.key === "End"
          ? tabs[tabs.length - 1]
          : tabs[(index + direction + tabs.length) % tabs.length]
    onCategoryChange(next.value)
  }

  return (
    <div
      className={cn(
        showControls
          ? "flex min-h-0 min-w-0 flex-col overflow-hidden rounded-[var(--app-radius-card)] border border-[var(--app-divider)] bg-[var(--app-surface)] shadow-[var(--app-shadow-card)]"
          : "flex min-w-0 flex-col gap-3",
        className
      )}
    >
      {showControls ? (
      <div className="border-b border-[var(--app-divider)] p-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-[var(--app-heading)]">
            موضوع‌ها و کانال‌ها
          </h2>
          <span className="text-[11px] text-[var(--app-text-secondary)] tabular-nums">
            {typeof totalTopicCount === "number"
              ? `${numberFormatter.format(totalTopicCount)} موضوع`
              : "—"}
          </span>
        </div>
        <div
          className="mt-2 grid grid-cols-2 gap-1 rounded-xl bg-[var(--app-background)] p-1"
          role="tablist"
          aria-label="دسته موضوع‌ها"
        >
          {tabs.map((tab, index) => {
            const stats = categoryStats?.[tab.value]
            const selected = category === tab.value
            return (
              <Button
                key={tab.value}
                type="button"
                size="sm"
                variant={selected ? "default" : "ghost"}
                role="tab"
                aria-selected={selected}
                aria-label={tab.label}
                title={
                  stats
                    ? `${tab.label}: ${stats.topicCount} موضوع، ${stats.channelCount} کانال${stats.unreadCount ? `، ${stats.unreadCount} خوانده‌نشده` : ""}${stats.openQuestionCount ? `، ${stats.openQuestionCount} پرسش باز` : ""}`
                    : tab.label
                }
                tabIndex={selected ? 0 : -1}
                className="h-auto flex-col gap-0.5 rounded-lg px-2 py-1.5"
                onClick={() => onCategoryChange(tab.value)}
                onKeyDown={(event) => handleTabKeyDown(event, index)}
              >
                <span className="flex items-center gap-1.5 text-xs font-semibold">
                  {tab.label}
                  {stats && stats.unreadCount > 0 ? (
                    <span className="rounded-full bg-[var(--destructive-foreground)] px-1.5 text-[10px] text-[var(--on-primary)] tabular-nums">
                      {numberFormatter.format(stats.unreadCount)}
                    </span>
                  ) : null}
                </span>
                <span
                  className={cn(
                    "text-[10px] font-normal tabular-nums",
                    selected
                      ? "opacity-80"
                      : "text-[var(--app-text-secondary)]"
                  )}
                >
                  {stats
                    ? `${numberFormatter.format(stats.topicCount)} موضوع · ${numberFormatter.format(stats.channelCount)} کانال${stats.openQuestionCount ? ` · ${numberFormatter.format(stats.openQuestionCount)} پرسش` : ""}`
                    : "—"}
                </span>
              </Button>
            )
          })}
        </div>
        <div className="relative mt-2">
          <Search
            className="pointer-events-none absolute end-2.5 top-1/2 size-3.5 -translate-y-1/2 text-[var(--app-icon-muted)]"
            aria-hidden="true"
          />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="جست‌وجوی موضوع یا کانال..."
            aria-label="جست‌وجو در موضوع‌ها و کانال‌ها"
            className="h-9 rounded-lg pe-8 text-xs"
          />
          {search ? (
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="پاک کردن جست‌وجو"
              onClick={() => setSearch("")}
              className="absolute start-2 top-1/2 size-6 -translate-y-1/2 rounded-md"
            >
              <X className="size-3.5" aria-hidden="true" />
            </Button>
          ) : null}
        </div>
      </div>
      ) : null}

      <div
        className={cn(
          "min-h-0 flex-1",
          showControls
            ? "app-scrollbar overflow-y-auto p-2.5"
            : "overflow-visible p-0"
        )}
      >
        {filteredTopics.length ? (
          <div className="grid gap-3">
            {filteredTopics.map((topic) => {
              const isCollapsed = collapsed.has(topic.id)
              const topicActions: RowAction[] = []
              if (canUpdateTopic)
                topicActions.push({
                  id: "edit",
                  label: "ویرایش موضوع",
                  icon: Pencil,
                  onAction: () => onEditTopic(topic),
                })
              if (canCreateChannel)
                topicActions.push({
                  id: "create-channel",
                  label: "ایجاد کانال",
                  icon: Plus,
                  onAction: () => onCreateChannel(topic),
                })
              if (canDeleteTopic)
                topicActions.push({
                  id: "archive",
                  label: "بایگانی موضوع",
                  icon: Trash2,
                  danger: true,
                  onAction: () => onArchiveTopic(topic),
                  confirmation: {
                    title: "بایگانی موضوع؟",
                    description:
                      "موضوع و همه کانال‌های آن بایگانی می‌شوند؛ گفتگوها حذف نخواهند شد.",
                  },
                })
              return (
                <section
                  key={topic.id}
                  className="overflow-hidden rounded-2xl border border-[var(--app-divider)] bg-[var(--app-surface)] shadow-[var(--app-shadow-card)]"
                >
                  <div className="collab-message flex items-center gap-0.5 px-2.5 py-2">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-auto min-w-0 flex-1 items-center justify-start gap-2 whitespace-normal rounded-xl px-1 py-1 text-start font-normal hover:bg-transparent aria-expanded:bg-transparent"
                      onClick={() => toggleTopic(topic.id)}
                      aria-expanded={!isCollapsed}
                    >
                      <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-[var(--app-divider)] bg-[var(--app-background)] text-[var(--app-primary)]">
                        <Building2 className="size-4" aria-hidden="true" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex min-w-0 flex-wrap items-center gap-1.5">
                          <span
                            className="min-w-0 max-w-full truncate text-sm font-bold text-[var(--app-heading)]"
                            title={topic.name}
                          >
                            {topic.name}
                          </span>
                          {topic.unreadCount ? (
                            <span className="shrink-0 rounded-full bg-[var(--app-primary-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--app-primary)] tabular-nums">
                              {numberFormatter.format(topic.unreadCount)}{" "}
                              خوانده‌نشده
                            </span>
                          ) : null}
                        </span>
                        <span className="mt-0.5 flex items-center gap-1.5 text-[10px] text-[var(--app-text-secondary)]">
                          <span className="rounded-full border border-[var(--app-divider)] bg-[var(--app-background)] px-1.5 py-0.5 tabular-nums">
                            {numberFormatter.format(topic.channels.length)} کانال
                          </span>
                          {isCollapsed ? (
                            <span>باز کردن موضوع</span>
                          ) : (
                            <span>نمایش کانال‌ها</span>
                          )}
                        </span>
                      </span>
                      {isCollapsed ? (
                        <ChevronLeft
                          className="size-3.5 shrink-0 text-[var(--app-text-secondary)]"
                          aria-hidden="true"
                        />
                      ) : (
                        <ChevronDown
                          className="size-3.5 shrink-0 text-[var(--app-text-secondary)]"
                          aria-hidden="true"
                        />
                      )}
                    </Button>
                    {canCreateChannel ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        className="size-7 shrink-0 rounded-lg"
                        aria-label={`ایجاد کانال در ${topic.name}`}
                        title="ایجاد کانال"
                        onClick={() => onCreateChannel(topic)}
                      >
                        <Plus className="size-3.5" aria-hidden="true" />
                      </Button>
                    ) : null}
                    <div className="collab-hover-actions shrink-0">
                      <RowActionMenu actions={topicActions} />
                    </div>
                  </div>

                  {!isCollapsed ? (
                    <div className="grid gap-1.5 border-t border-[var(--app-divider)] p-2">
                      {topic.channels.length ? (
                        topic.channels.map((channel) => (
                          <ChannelRow
                            key={channel.id}
                            channel={channel}
                            topic={topic}
                            selected={channel.id === selectedChannelId}
                            needsAnswer={
                              questionChannelIds?.has(channel.id) ?? false
                            }
                            summary={channelSummaries?.[channel.id]}
                            canUpdateChannel={canUpdateChannel}
                            canDeleteChannel={canDeleteChannel}
                            onSelectChannel={onSelectChannel}
                            onEditChannel={onEditChannel}
                            onArchiveChannel={onArchiveChannel}
                            onOpenFiles={onOpenFiles}
                          />
                        ))
                      ) : (
                        <p className="px-2 py-2 text-[11px] text-[var(--app-text-secondary)]">
                          کانالی در این موضوع وجود ندارد.
                        </p>
                      )}
                    </div>
                  ) : null}
                </section>
              )
            })}
          </div>
        ) : search.trim() ? (
          <div className="p-5 text-center">
            <p className="text-xs font-semibold text-[var(--app-heading)]">
              نتیجه‌ای برای جست‌وجو پیدا نشد
            </p>
            <p className="mt-1 text-[11px] leading-5 text-[var(--app-text-secondary)]">
              عبارت دیگری را امتحان کنید یا جست‌وجو را پاک کنید.
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="mt-3 h-8 rounded-lg text-xs"
              onClick={() => setSearch("")}
            >
              پاک کردن جست‌وجو
            </Button>
          </div>
        ) : (
          <div className="p-5 text-center text-xs text-[var(--app-text-secondary)]">
            در این دسته هنوز موضوع قابل مشاهده‌ای وجود ندارد.
          </div>
        )}
      </div>
    </div>
  )
}
