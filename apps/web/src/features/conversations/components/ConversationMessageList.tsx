import {
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react"
import { ArrowDown, MessageSquareText } from "lucide-react"

import { Button } from "@workspace/ui/components/button"
import { cn } from "@workspace/ui/lib/utils"

import { EmptyState } from "@/components/shared/EmptyState"

import type { ConversationMessage } from "../types/conversation.types"
import {
  formatConversationDay,
  formatConversationTime,
} from "../utils/conversationFormat"
import { compareConversationMessages } from "../utils/conversationSync"
import { ConversationMessageItem } from "./ConversationMessageItem"

function authorKey(message: ConversationMessage) {
  if (message.senderType === "ASSISTANT") return "assistant"
  return `user:${message.authorId ?? message.author?.id ?? "unknown"}`
}

function shouldGroup(
  previous: ConversationMessage | undefined,
  current: ConversationMessage
) {
  if (!previous) return false
  if (authorKey(previous) !== authorKey(current)) return false
  const previousTime = Date.parse(previous.createdAt)
  const currentTime = Date.parse(current.createdAt)
  if (!Number.isFinite(previousTime) || !Number.isFinite(currentTime)) {
    return false
  }
  return Math.abs(currentTime - previousTime) <= 5 * 60_000
}

export type ConversationMessageListProps = {
  entityKey: string
  messages: ConversationMessage[]
  currentUserId?: string
  canModerate: boolean
  answeredQuestionIds: Set<string>
  initialUnreadCount: number
  lastReadAt?: string | null
  focusMessageId?: string
  hasNextPage?: boolean
  isFetchingNextPage?: boolean
  onLoadOlder?: () => Promise<unknown>
  onReply: (message: ConversationMessage) => void
  onEdit: (message: ConversationMessage) => void
  onDelete: (message: ConversationMessage) => void
  bounded?: boolean
  composerTextareaId?: string
}

function getInitialUnreadMarker(
  messages: ConversationMessage[],
  initialUnreadCount: number,
  lastReadAt: string | null | undefined,
  currentUserId: string | undefined
): { id: string; label: string } | null {
  const sorted = [...messages].sort(compareConversationMessages)
  if (!sorted.length) return null
  const lastReadTime = lastReadAt ? Date.parse(lastReadAt) : Number.NaN
  if (Number.isFinite(lastReadTime)) {
    const firstUnread = sorted.find((message) => {
      const createdAt = Date.parse(message.createdAt)
      return (
        Number.isFinite(createdAt) &&
        createdAt > lastReadTime &&
        (message.authorId !== currentUserId ||
          message.senderType === "ASSISTANT")
      )
    })
    if (!firstUnread) return null
    return {
      id: firstUnread.id,
      label: `پیام‌های نخوانده از ساعت ${formatConversationTime(lastReadAt)}`,
    }
  }
  if (initialUnreadCount > 0) {
    const index = Math.max(0, sorted.length - initialUnreadCount)
    return {
      id: sorted[index]?.id ?? sorted[0].id,
      label: "پیام‌های نخوانده",
    }
  }
  return null
}

export const ConversationMessageList = memo(function ConversationMessageList({
  entityKey,
  messages,
  currentUserId,
  canModerate,
  answeredQuestionIds,
  initialUnreadCount: initialUnreadCountProp,
  lastReadAt,
  focusMessageId,
  hasNextPage = false,
  isFetchingNextPage = false,
  onLoadOlder,
  onReply,
  onEdit,
  onDelete,
  bounded = false,
  composerTextareaId,
}: ConversationMessageListProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [unreadMarker] = useState(() =>
    getInitialUnreadMarker(
      messages,
      initialUnreadCountProp,
      lastReadAt,
      currentUserId
    )
  )
  const handledFocusRef = useRef<string | null>(null)
  const [showJump, setShowJump] = useState(false)
  const wasAtBottomRef = useRef(true)
  const initializedKeyRef = useRef("")
  const previousMessagesRef = useRef<ConversationMessage[]>([])
  const pendingRestoreRef = useRef<{
    height: number
    top: number
    oldestId: string | null
  } | null>(null)
  useLayoutEffect(() => {
    const element = containerRef.current
    if (!element) return
    const previous = previousMessagesRef.current
    if (initializedKeyRef.current !== entityKey) {
      initializedKeyRef.current = entityKey
      previousMessagesRef.current = messages
      pendingRestoreRef.current = null
      element.scrollTop = element.scrollHeight
      wasAtBottomRef.current = true
      setShowJump(false)
      return
    }
    if (pendingRestoreRef.current) {
      const pending = pendingRestoreRef.current
      const nextOldestId = messages[0]?.id ?? null
      if (nextOldestId !== pending.oldestId) {
        pendingRestoreRef.current = null
        element.scrollTop = element.scrollHeight - pending.height + pending.top
        previousMessagesRef.current = messages
        return
      }
    }
    const previousLastId = previous[previous.length - 1]?.id
    const nextLastId = messages[messages.length - 1]?.id
    const previousIds = new Set(previous.map((message) => message.id))
    const hasNewAtEnd = Boolean(
      nextLastId &&
        nextLastId !== previousLastId &&
        !previousIds.has(nextLastId)
    )
    if (hasNewAtEnd) {
      if (wasAtBottomRef.current) {
        element.scrollTop = element.scrollHeight
        setShowJump(false)
      } else {
        setShowJump(true)
      }
    }
    previousMessagesRef.current = messages
  }, [messages, entityKey])

  useEffect(() => {
    if (!focusMessageId || handledFocusRef.current === focusMessageId) return
    const target = document.getElementById(
      `conversation-message-${focusMessageId}`
    )
    if (!target) return
    handledFocusRef.current = focusMessageId
    const reduced = window.matchMedia?.(
      "(prefers-reduced-motion: reduce)"
    ).matches
    target.scrollIntoView?.({
      block: "center",
      behavior: reduced ? "auto" : "smooth",
    })
    target.focus?.({ preventScroll: true })
  }, [focusMessageId, messages])

  const handleScroll = useCallback(() => {
    const element = containerRef.current
    if (!element) return
    const atBottom =
      element.scrollHeight - element.scrollTop - element.clientHeight <= 80
    wasAtBottomRef.current = atBottom
    if (atBottom) setShowJump(false)
  }, [])

  const scrollToBottom = useCallback(() => {
    const element = containerRef.current
    if (!element) return
    const reduced = window.matchMedia?.(
      "(prefers-reduced-motion: reduce)"
    ).matches
    element.scrollTo({
      top: element.scrollHeight,
      behavior: reduced ? "auto" : "smooth",
    })
    wasAtBottomRef.current = true
    setShowJump(false)
  }, [])

  const handleLoadOlder = useCallback(async () => {
    const element = containerRef.current
    if (!element || !onLoadOlder) return
    pendingRestoreRef.current = {
      height: element.scrollHeight,
      top: element.scrollTop,
      oldestId: previousMessagesRef.current[0]?.id ?? null,
    }
    try {
      await onLoadOlder()
    } catch {
      pendingRestoreRef.current = null
    }
  }, [onLoadOlder])

  const items = useMemo(() => {
    const sorted = [...messages].sort(compareConversationMessages)
    return sorted.map((message, index) => {
      const previous = sorted[index - 1]
      const messageDate = new Date(message.createdAt)
      const previousDate = previous ? new Date(previous.createdAt) : null
      const showDateSeparator =
        !previousDate ||
        Number.isNaN(messageDate.getTime()) ||
        Number.isNaN(previousDate.getTime()) ||
        messageDate.toDateString() !== previousDate.toDateString()
      return {
        message,
        groupedWithPrevious: shouldGroup(previous, message),
        showDateSeparator,
      }
    })
  }, [messages])

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <div
        ref={containerRef}
        role="log"
        aria-relevant="additions"
        aria-label="پیام‌های گفتگو"
        onScroll={handleScroll}
        className={`app-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-3 sm:px-5 ${bounded ? "max-h-[min(65dvh,560px)]" : ""}`}
      >
        {hasNextPage ? (
          <div className="mb-3 flex justify-center">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 rounded-lg text-[11px]"
              disabled={isFetchingNextPage}
              onClick={() => void handleLoadOlder()}
            >
              {isFetchingNextPage
                ? "در حال دریافت..."
                : "بارگذاری پیام‌های قدیمی‌تر"}
            </Button>
          </div>
        ) : null}

        {items.length ? (
          <div className="grid gap-1.5">
            {items.map(
              ({ message, groupedWithPrevious, showDateSeparator }) => {
              const focused = message.id === focusMessageId
              return (
                <div
                  key={message.id}
                  id={`conversation-message-${message.id}`}
                  tabIndex={focused ? -1 : undefined}
                  className={cn(
                    "min-w-0 rounded-xl transition-shadow focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--app-focus)]",
                    focused &&
                      "ring-2 ring-[var(--app-primary)]/40 ring-offset-2 ring-offset-[var(--app-surface)]"
                  )}
                >
                  {showDateSeparator ? (
                    <div className="my-2 flex justify-center">
                      <span className="rounded-full border border-[var(--app-divider)] bg-[var(--app-surface)]/85 px-3 py-1 text-[10px] text-[var(--app-text-secondary)]">
                        {formatConversationDay(message.createdAt)}
                      </span>
                    </div>
                  ) : null}
                  {unreadMarker && message.id === unreadMarker.id ? (
                    <div className="my-2 flex items-center gap-2 text-[11px] font-medium text-[var(--app-primary)]">
                      <span className="h-px flex-1 bg-[var(--app-divider)]" />
                      {unreadMarker.label}
                      <span className="h-px flex-1 bg-[var(--app-divider)]" />
                    </div>
                  ) : null}
                  <ConversationMessageItem
                    message={message}
                    currentUserId={currentUserId}
                    canModerate={canModerate}
                    answered={answeredQuestionIds.has(message.id)}
                    groupedWithPrevious={groupedWithPrevious}
                    onReply={onReply}
                    onEdit={onEdit}
                    onDelete={onDelete}
                  />
                </div>
              )
            })}
          </div>
        ) : (
          <EmptyState
            icon={MessageSquareText}
            title="هنوز گفتگویی ثبت نشده است"
            description="اولین یادداشت یا پرسش را ثبت کنید."
            action={
              composerTextareaId ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="rounded-lg text-xs"
                  onClick={() =>
                    document.getElementById(composerTextareaId)?.focus()
                  }
                >
                  نوشتن اولین پیام
                </Button>
              ) : undefined
            }
          />
        )}
      </div>

      {showJump ? (
        <Button
          type="button"
          size="sm"
          className="absolute bottom-3 left-1/2 z-10 h-8 -translate-x-1/2 rounded-full px-3 text-xs shadow-[var(--app-shadow-popover)]"
          onClick={scrollToBottom}
        >
          <ArrowDown className="size-3.5" aria-hidden="true" />
          پیام جدید
        </Button>
      ) : null}
    </div>
  )
})
