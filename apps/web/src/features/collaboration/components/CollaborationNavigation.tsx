import { useMemo, useState, type KeyboardEvent as ReactKeyboardEvent } from "react"
import type { LucideIcon } from "lucide-react"
import {
  ChevronDown,
  ChevronLeft,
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
import { SurfaceCard } from "@/components/shared/SurfaceCard"
import { getApiErrorMessage } from "@/lib/apiResponse"
import type {
  CollaborationChannel,
  CollaborationTopic,
  CollaborationTopicCategory,
} from "../types/collaboration.types"
import {
  filterCollaborationTopics,
  formatChannelLastMessageTime,
  getCollaborationCategoryStats,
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

export function CollaborationNavigation({
  topics,
  category,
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
  className,
}: {
  topics: CollaborationTopic[]
  category: CollaborationTopicCategory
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
  onEditChannel: (channel: CollaborationChannel) => void
  onArchiveChannel: (channel: CollaborationChannel) => Promise<unknown>
  className?: string
}) {
  const [search, setSearch] = useState("")
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set())
  const stats = useMemo(
    () => getCollaborationCategoryStats(topics),
    [topics]
  )
  const filteredTopics = useMemo(
    () => filterCollaborationTopics(topics, category, search),
    [category, search, topics]
  )
  const tabs = [
    { value: "TENDER" as const, label: "مناقصات" },
    { value: "INTERNAL" as const, label: "داخلی" },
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
    <SurfaceCard
      className={cn(
        "flex min-h-0 flex-col overflow-hidden 2xl:sticky 2xl:top-4 2xl:h-full",
        className
      )}
    >
      <div className="border-b border-[var(--app-divider)] p-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-[var(--app-heading)]">
            موضوع‌ها و کانال‌ها
          </h2>
          <span className="text-[11px] text-[var(--app-text-secondary)] tabular-nums">
            {numberFormatter.format(topics.length)} موضوع
          </span>
        </div>
        <div
          className="mt-2 grid grid-cols-2 gap-1 rounded-xl bg-[var(--app-background)] p-1"
          role="tablist"
          aria-label="دسته موضوع‌ها"
        >
          {tabs.map((tab, index) => {
            const categoryStats = stats[tab.value]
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
                title={`${tab.label}: ${categoryStats.topicCount} موضوع، ${categoryStats.channelCount} کانال${categoryStats.unreadCount ? `، ${categoryStats.unreadCount} خوانده‌نشده` : ""}`}
                tabIndex={selected ? 0 : -1}
                className="h-auto flex-col gap-0.5 rounded-lg px-2 py-1.5"
                onClick={() => onCategoryChange(tab.value)}
                onKeyDown={(event) => handleTabKeyDown(event, index)}
              >
                <span className="flex items-center gap-1.5 text-xs font-semibold">
                  {tab.label}
                  {categoryStats.unreadCount > 0 ? (
                    <span className="rounded-full bg-[var(--destructive-foreground)] px-1.5 text-[10px] text-[var(--on-primary)] tabular-nums">
                      {numberFormatter.format(categoryStats.unreadCount)}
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
                  {numberFormatter.format(categoryStats.topicCount)} موضوع ·{" "}
                  {numberFormatter.format(categoryStats.channelCount)} کانال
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

      <div className="min-h-0 flex-1 overflow-y-auto p-2.5">
        {filteredTopics.length ? (
          <div className="grid gap-2">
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
                  className="overflow-hidden rounded-xl border border-[var(--app-divider)]"
                >
                  <div className="collab-message flex items-center gap-0.5 bg-[var(--app-surface)] px-1.5 py-1.5">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-auto min-w-0 flex-1 items-center justify-start gap-1.5 whitespace-normal rounded-lg px-1.5 py-1 text-start font-normal hover:bg-[var(--app-background)] aria-expanded:bg-transparent"
                      onClick={() => toggleTopic(topic.id)}
                      aria-expanded={!isCollapsed}
                    >
                      {isCollapsed ? (
                        <ChevronLeft
                          className="size-3.5 shrink-0"
                          aria-hidden="true"
                        />
                      ) : (
                        <ChevronDown
                          className="size-3.5 shrink-0"
                          aria-hidden="true"
                        />
                      )}
                      <span
                        className="min-w-0 flex-1 truncate text-xs font-bold text-[var(--app-heading)]"
                        title={topic.name}
                      >
                        {topic.name}
                      </span>
                      {topic.unreadCount ? (
                        <span className="shrink-0 rounded-full bg-[var(--app-primary-soft)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--app-primary)] tabular-nums">
                          {numberFormatter.format(topic.unreadCount)}
                        </span>
                      ) : null}
                    </Button>
                    <div className="collab-hover-actions shrink-0">
                      <RowActionMenu actions={topicActions} />
                    </div>
                  </div>

                  {!isCollapsed ? (
                    <div className="grid gap-1 border-t border-[var(--app-divider)] p-1.5">
                      {topic.channels.length ? (
                        topic.channels.map((channel) => {
                          const selected =
                            channel.id === selectedChannelId
                          const channelActions: RowAction[] = []
                          if (canUpdateChannel)
                            channelActions.push({
                              id: "edit",
                              label: "ویرایش کانال",
                              icon: Pencil,
                              onAction: () => onEditChannel(channel),
                            })
                          if (canDeleteChannel)
                            channelActions.push({
                              id: "archive",
                              label: "بایگانی کانال",
                              icon: Trash2,
                              danger: true,
                              onAction: () => onArchiveChannel(channel),
                              confirmation: {
                                title: "بایگانی کانال؟",
                                description:
                                  "کانال از فهرست فعال خارج می‌شود؛ سابقه گفتگو حذف نخواهد شد.",
                              },
                            })
                          return (
                            <div
                              key={channel.id}
                              className={cn(
                                "collab-message group flex items-start rounded-lg border border-transparent transition-colors",
                                selected
                                  ? "border-[var(--app-primary)]/20 bg-[var(--app-primary-soft)]/70 text-[var(--app-primary)]"
                                  : "hover:bg-[var(--app-background)]"
                              )}
                            >
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() =>
                                  onSelectChannel(channel, topic)
                                }
                                aria-current={selected ? "page" : undefined}
                                className="h-auto min-w-0 flex-1 items-start justify-start gap-2 whitespace-normal rounded-lg px-2 py-1.5 text-start font-normal hover:bg-transparent"
                              >
                                <span className="mt-0.5 shrink-0">
                                  {channel.visibility === "PRIVATE" ? (
                                    <LockKeyhole
                                      className="size-3.5"
                                      aria-hidden="true"
                                    />
                                  ) : (
                                    <Hash
                                      className="size-3.5"
                                      aria-hidden="true"
                                    />
                                  )}
                                </span>
                                <span className="min-w-0 flex-1">
                                  <span className="flex min-w-0 items-center gap-1.5">
                                    <span
                                      className="min-w-0 flex-1 truncate text-xs font-semibold"
                                      title={channel.name}
                                    >
                                      {channel.name}
                                    </span>
                                    {channel.unreadCount > 0 ? (
                                      <span
                                        className="shrink-0 rounded-full bg-[var(--app-primary)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--app-on-primary)] tabular-nums"
                                        aria-label={`${channel.unreadCount} پیام خوانده‌نشده`}
                                      >
                                        {numberFormatter.format(
                                          channel.unreadCount
                                        )}
                                      </span>
                                    ) : null}
                                  </span>
                                  <ChannelPreview channel={channel} />
                                  <span className="mt-0.5 flex items-center gap-1 text-[10px] text-[var(--app-text-secondary)]">
                                    <UsersRound
                                      className="size-2.5"
                                      aria-hidden="true"
                                    />
                                    <span className="tabular-nums">
                                      {numberFormatter.format(
                                        channel.memberCount ?? 0
                                      )}{" "}
                                      عضو
                                    </span>
                                    {!channel.isMember &&
                                    channel.visibility === "PUBLIC" ? (
                                      <span className="ms-1 rounded-full bg-[var(--app-background)] px-1.5 py-0.5">
                                        عضویت خودکار
                                      </span>
                                    ) : null}
                                  </span>
                                </span>
                              </Button>
                              <div className="collab-hover-actions shrink-0 pt-0.5 pe-0.5">
                                <RowActionMenu actions={channelActions} />
                              </div>
                            </div>
                          )
                        })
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
    </SurfaceCard>
  )
}
