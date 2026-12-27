import {
  memo,
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react"
import { ArrowDown, MessageSquareText } from "lucide-react"

import { Button } from "@workspace/ui/components/button"

import { EmptyState } from "@/components/shared/EmptyState"

import type { ConversationMessage } from "../types/conversation.types"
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
  hasNextPage?: boolean
  isFetchingNextPage?: boolean
  onLoadOlder?: () => Promise<unknown>
  onReply: (message: ConversationMessage) => void
  onEdit: (message: ConversationMessage) => void
  onDelete: (message: ConversationMessage) => void
  bounded?: boolean
  composerTextareaId?: string
}

export const ConversationMessageList = memo(function ConversationMessageList({
  entityKey,
  messages,
  currentUserId,
  canModerate,
  answeredQuestionIds,
  initialUnreadCount: initialUnreadCountProp,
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
  const [unreadMarkerId] = useState<string | null>(() => {
    if (initialUnreadCountProp <= 0 || !messages.length) return null
    const index = Math.max(0, messages.length - initialUnreadCountProp)
    return messages[index]?.id ?? null
  })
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
    return sorted.map((message, index) => ({
      message,
      groupedWithPrevious: shouldGroup(sorted[index - 1], message),
    }))
  }, [messages])

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <div
        ref={containerRef}
        role="log"
        aria-relevant="additions"
        aria-label="پیام‌های گفتگو"
        onScroll={handleScroll}
        className={`min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-3 sm:px-5 ${bounded ? "max-h-[min(65dvh,560px)]" : ""}`}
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
            {items.map(({ message, groupedWithPrevious }) => (
              <div key={message.id} className="min-w-0">
                {message.id === unreadMarkerId ? (
                  <div className="my-2 flex items-center gap-2 text-[11px] font-medium text-[var(--app-primary)]">
                    <span className="h-px flex-1 bg-[var(--app-divider)]" />
                    پیام‌های نخوانده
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
            ))}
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
