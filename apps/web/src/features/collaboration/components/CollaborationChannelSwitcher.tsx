import { useMemo, useState } from "react"
import {
  ChevronDown,
  Hash,
  LayoutGrid,
  LockKeyhole,
  Search,
} from "lucide-react"

import { Button } from "@workspace/ui/components/button"
import { Input } from "@workspace/ui/components/input"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@workspace/ui/components/popover"
import { cn } from "@workspace/ui/lib/utils"

import type {
  CollaborationChannel,
  CollaborationTopic,
} from "../types/collaboration.types"
import { getCollaborationCategoryLabel } from "../utils/collaborationModel"

const numberFormatter = new Intl.NumberFormat("fa-IR", {
  maximumFractionDigits: 0,
})

export function CollaborationChannelSwitcher({
  topics,
  selectedChannelId,
  onSelectChannel,
  onBackToOverview,
  overviewLabel = "مرکز همکاری",
  className,
}: {
  topics: CollaborationTopic[]
  selectedChannelId: string
  onSelectChannel: (
    channel: CollaborationChannel,
    topic: CollaborationTopic
  ) => void
  onBackToOverview: () => void
  overviewLabel?: string
  className?: string
}) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState("")

  const groups = useMemo(() => {
    const query = search.trim().toLowerCase()
    if (!query) return topics
    return topics.flatMap((topic) => {
      const topicMatches =
        topic.name.toLowerCase().includes(query) ||
        (topic.description ?? "").toLowerCase().includes(query)
      const channels = topicMatches
        ? topic.channels
        : topic.channels.filter(
            (channel) =>
              channel.name.toLowerCase().includes(query) ||
              (channel.description ?? "").toLowerCase().includes(query)
          )
      return channels.length ? [{ ...topic, channels }] : []
    })
  }, [search, topics])

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (!next) setSearch("")
      }}
    >
      <PopoverTrigger
        render={
          <Button
            type="button"
            variant="outline"
            size="sm"
            className={cn(
              "h-8 gap-1.5 rounded-xl px-2.5 text-[11px]",
              className
            )}
          />
        }
      >
        تغییر کانال
        <ChevronDown className="size-3.5" aria-hidden="true" />
      </PopoverTrigger>
      <PopoverContent
        align="end"
        side="bottom"
        dir="rtl"
        className="w-80 max-w-[calc(100vw-1rem)] overflow-x-hidden rounded-2xl p-2"
      >
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-9 w-full justify-start gap-2 rounded-xl px-2 text-xs"
          onClick={() => {
            onBackToOverview()
            setOpen(false)
          }}
        >
          <LayoutGrid className="size-3.5" aria-hidden="true" />
          همه کانال‌ها · {overviewLabel}
        </Button>
        <div className="relative mt-1">
          <Search
            className="pointer-events-none absolute end-2.5 top-1/2 size-3.5 -translate-y-1/2 text-[var(--app-icon-muted)]"
            aria-hidden="true"
          />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="جست‌وجوی کانال..."
            aria-label="جست‌وجوی کانال برای تغییر"
            className="h-9 rounded-xl pe-8 text-xs"
          />
        </div>
        <div className="app-scrollbar mt-2 max-h-80 min-w-0 overflow-x-hidden overflow-y-auto overscroll-contain">
          {groups.length ? (
            <div className="grid min-w-0 gap-2">
              {groups.map((topic) => (
                <div key={topic.id} className="min-w-0">
                  <p
                    className="truncate px-2 py-1 text-[10px] font-semibold text-[var(--app-text-secondary)]"
                    title={`${topic.name} · ${getCollaborationCategoryLabel(topic.category)}`}
                  >
                    {topic.name} ·{" "}
                    {getCollaborationCategoryLabel(topic.category)}
                  </p>
                  <div className="grid min-w-0 gap-0.5">
                    {topic.channels.map((channel) => {
                      const active = channel.id === selectedChannelId
                      return (
                        <Button
                          key={channel.id}
                          type="button"
                          variant="ghost"
                          size="sm"
                          className={cn(
                            "h-auto min-w-0 w-full justify-start gap-2 overflow-hidden rounded-lg px-2 py-1.5 text-start text-xs font-normal",
                            active &&
                              "bg-[var(--app-primary-soft)] text-[var(--app-primary)] hover:bg-[var(--app-primary-soft)]"
                          )}
                          title={channel.name}
                          onClick={() => {
                            onSelectChannel(channel, topic)
                            setOpen(false)
                          }}
                        >
                          {channel.visibility === "PRIVATE" ? (
                            <LockKeyhole
                              className="size-3 shrink-0"
                              aria-hidden="true"
                            />
                          ) : (
                            <Hash
                              className="size-3 shrink-0"
                              aria-hidden="true"
                            />
                          )}
                          <span
                            className="min-w-0 flex-1 truncate"
                            title={channel.name}
                          >
                            {channel.name}
                          </span>
                          {channel.unreadCount > 0 ? (
                            <span className="shrink-0 rounded-full bg-[var(--app-primary)] px-1.5 py-0.5 text-[9px] font-semibold text-[var(--app-on-primary)] tabular-nums">
                              {numberFormatter.format(channel.unreadCount)}
                            </span>
                          ) : null}
                        </Button>
                      )
                    })}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="p-4 text-center text-[11px] text-[var(--app-text-secondary)]">
              کانالی با این نام پیدا نشد.
            </p>
          )}
        </div>
      </PopoverContent>
    </Popover>
  )
}
