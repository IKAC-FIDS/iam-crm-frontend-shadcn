import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { CheckCircle2, MessageSquareText } from "lucide-react"

import { Button } from "@workspace/ui/components/button"

import { ConfirmDialog } from "@/components/shared/ConfirmDialog"
import { ErrorState } from "@/components/shared/ErrorState"
import { LoadingState } from "@/components/shared/LoadingState"
import { StatusBadge } from "@/components/shared/StatusBadge"
import { SurfaceCard } from "@/components/shared/SurfaceCard"
import { useAuthStore } from "@/store/authStore"
import { toast } from "sonner"

import {
  useConversation,
  useConversationMutations,
} from "../hooks/useConversation"
import type {
  ConversationEntityType,
  ConversationMessage,
} from "../types/conversation.types"
import { getConversationErrorMessage } from "../utils/conversationErrors"
import {
  collectConversationMessages,
  getConversationPages,
} from "../utils/conversationSync"
import {
  ConversationComposer,
  type ComposerSubmitPayload,
} from "./ConversationComposer"
import { ConversationMessageList } from "./ConversationMessageList"

type EntityConversationPanelProps = {
  entityType: ConversationEntityType
  entityId: string
  enabled?: boolean
  title?: string
  description?: string
  showStatus?: boolean
  /** Renders inside a parent-owned card/header (used by collaboration channels). */
  embedded?: boolean
  focusMessageId?: string
}

export function EntityConversationPanel(props: EntityConversationPanelProps) {
  return (
    <EntityConversationPanelInner
      key={`${props.entityType}:${props.entityId}`}
      {...props}
    />
  )
}

function EntityConversationPanelInner({
  entityType,
  entityId,
  enabled = true,
  title = "گفتگو",
  description = "پرسش‌ها و هماهنگی‌های داخلی این مورد",
  showStatus = true,
  embedded = false,
  focusMessageId,
}: EntityConversationPanelProps) {
  const user = useAuthStore((state) => state.user)
  const query = useConversation(entityType, entityId, enabled)
  const mutations = useConversationMutations(entityType, entityId)
  const [replyTo, setReplyTo] = useState<ConversationMessage | null>(null)
  const [editing, setEditing] = useState<ConversationMessage | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<ConversationMessage | null>(
    null
  )
  const entityKey = `${entityType}:${entityId}`

  const pages = useMemo(() => getConversationPages(query.data), [query.data])
  const latestPage = pages[0]
  const messages = useMemo(
    () => collectConversationMessages(query.data),
    [query.data]
  )
  const answeredQuestionIds = useMemo(
    () =>
      new Set(
        messages
          .filter((item) => item.parentMessageId)
          .map((item) => item.parentMessageId as string)
      ),
    [messages]
  )

  const readGuardRef = useRef<string | null>(null)
  const readMutate = mutations.read.mutate
  const readPending = Boolean(mutations.read.isPending)
  useEffect(() => {
    if (!enabled || !latestPage || !latestPage.unreadCount || readPending) {
      return
    }
    const lastPersistedMessage = [...messages]
      .reverse()
      .find((message) => !message.localStatus)
    const lastMessageId = lastPersistedMessage?.id ?? ""
    const signature = `${latestPage.unreadCount}:${lastMessageId}`
    if (readGuardRef.current === signature) return
    readGuardRef.current = signature
    readMutate()
  }, [enabled, latestPage, messages, readMutate, readPending])

  const fetchNextPage = query.fetchNextPage
  const hasNextPage = Boolean(query.hasNextPage)
  const isFetchingNextPage = Boolean(query.isFetchingNextPage)
  const hasFocusedMessage = Boolean(
    focusMessageId && messages.some((message) => message.id === focusMessageId)
  )
  useEffect(() => {
    if (
      !focusMessageId ||
      hasFocusedMessage ||
      !hasNextPage ||
      isFetchingNextPage
    ) {
      return
    }
    void fetchNextPage()
  }, [
    fetchNextPage,
    focusMessageId,
    hasFocusedMessage,
    hasNextPage,
    isFetchingNextPage,
  ])

  const canModerate =
    user?.role === "ADMIN" || user?.role === "MANAGER"

  const handleReply = useCallback((message: ConversationMessage) => {
    setEditing(null)
    setReplyTo(message)
  }, [])

  const handleEdit = useCallback((message: ConversationMessage) => {
    setReplyTo(null)
    setEditing(message)
  }, [])

  const handleDelete = useCallback((message: ConversationMessage) => {
    setDeleteTarget(message)
  }, [])

  const handleCancelContext = useCallback(() => {
    setReplyTo(null)
    setEditing(null)
  }, [])

  const handleSubmitted = useCallback(() => {
    setReplyTo(null)
    setEditing(null)
  }, [])

  async function handleSubmit(payload: ComposerSubmitPayload) {
    const value = payload.body.trim()
    if (!value && !payload.attachmentIds.length) return
    const referencePayload = payload.references.length
      ? { references: payload.references.map(({ type, id }) => ({ type, id })) }
      : {}
    const attachmentPayload = payload.attachmentIds.length
      ? { attachmentIds: payload.attachmentIds }
      : {}
    if (payload.botMode && entityType === "COLLABORATION_CHANNEL") {
      await mutations.bot.mutateAsync({
        body: value,
        requestId: crypto.randomUUID(),
        mentionedUserIds: payload.mentionedUserIds,
        ...referencePayload,
        ...attachmentPayload,
      })
      return
    }
    if (payload.editing) {
      await mutations.edit.mutateAsync({
        messageId: payload.editing.id,
        body: value,
      })
      return
    }
    await mutations.send.mutateAsync({
      body: value,
      type: payload.replyTo ? "ANSWER" : payload.type,
      parentMessageId: payload.replyTo?.id,
      mentionedUserIds: payload.mentionedUserIds,
      ...referencePayload,
      ...attachmentPayload,
    })
  }

  const textareaId = `conversation-${entityType}-${entityId}`

  if (query.isLoading) {
    const loading = (
      <div className="p-4 sm:p-5">
        <LoadingState rows={4} />
      </div>
    )
    return embedded ? (
      <div
        id="conversation"
        className="conversation-panel flex h-full min-h-0 flex-col overflow-hidden"
      >
        {loading}
      </div>
    ) : (
      <SurfaceCard id="conversation" className="conversation-panel overflow-hidden">
        {loading}
      </SurfaceCard>
    )
  }

  if (query.isError) {
    const error = (
      <div className="p-4 sm:p-5">
        <ErrorState
          title="دریافت گفتگو ناموفق بود"
          description="لطفاً دوباره تلاش کنید."
          retryLabel="تلاش دوباره"
          onRetry={() => void query.refetch()}
        />
      </div>
    )
    return embedded ? (
      <div
        id="conversation"
        className="conversation-panel flex h-full min-h-0 flex-col overflow-hidden"
      >
        {error}
      </div>
    ) : (
      <SurfaceCard id="conversation" className="conversation-panel overflow-hidden">
        {error}
      </SurfaceCard>
    )
  }

  const pending =
    Boolean(mutations.send.isPending) ||
    Boolean(mutations.edit.isPending) ||
    Boolean(mutations.bot.isPending)

  const content = (
    <>
      {!embedded ? (
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--app-divider)] px-4 py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-[var(--app-primary-soft)] text-[var(--app-primary)]">
              <MessageSquareText className="size-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-[var(--app-heading)]">
                {title}
              </h2>
              <p className="mt-0.5 line-clamp-1 text-[11px] text-[var(--app-text-secondary)]">
                {description}
              </p>
            </div>
            {latestPage?.unreadCount ? (
              <StatusBadge size="xs" tone="info">
                {latestPage.unreadCount.toLocaleString("fa-IR")} جدید
              </StatusBadge>
            ) : null}
          </div>
          {showStatus && latestPage?.thread ? (
            <div className="flex items-center gap-1.5">
              <StatusBadge
                size="xs"
                tone={
                  latestPage.thread.status === "OPEN" ? "warning" : "success"
                }
              >
                {latestPage.thread.status === "OPEN" ? "باز" : "حل‌شده"}
              </StatusBadge>
              {canModerate || latestPage.thread.createdById === user?.id ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-7 rounded-lg px-2 text-[11px]"
                  disabled={mutations.status.isPending}
                  onClick={() =>
                    mutations.status.mutate(
                      {
                        threadId: latestPage.thread!.id,
                        status:
                          latestPage.thread!.status === "OPEN"
                            ? "RESOLVED"
                            : "OPEN",
                      },
                      {
                        onError: (error) => {
                          toast.error(
                            getConversationErrorMessage(
                              error,
                              "تغییر وضعیت گفتگو انجام نشد."
                            )
                          )
                        },
                      }
                    )
                  }
                >
                  <CheckCircle2 className="size-3.5" aria-hidden="true" />
                  {latestPage.thread.status === "OPEN" ? "حل شد" : "بازگشایی"}
                </Button>
              ) : null}
            </div>
          ) : null}
        </header>
      ) : null}

      <div
        className={
          embedded
            ? "mx-auto flex min-h-0 w-full max-w-4xl flex-1 flex-col"
            : "flex min-h-0 flex-1 flex-col"
        }
      >
        <ConversationMessageList
          key={`messages:${entityKey}`}
          entityKey={entityKey}
          messages={messages}
          currentUserId={user?.id}
          answeredQuestionIds={answeredQuestionIds}
          initialUnreadCount={Math.max(0, latestPage?.unreadCount ?? 0)}
          lastReadAt={latestPage?.lastReadAt ?? null}
          focusMessageId={focusMessageId}
          hasNextPage={Boolean(query.hasNextPage)}
          isFetchingNextPage={Boolean(query.isFetchingNextPage)}
          onLoadOlder={
            query.fetchNextPage ? () => query.fetchNextPage!() : undefined
          }
          onReply={handleReply}
          onEdit={handleEdit}
          onDelete={handleDelete}
          bounded={!embedded}
          composerTextareaId={textareaId}
        />

        <ConversationComposer
          key={`composer:${entityKey}:${editing?.id ?? replyTo?.id ?? "root"}`}
          entityType={entityType}
          entityId={entityId}
          replyTo={replyTo}
          editing={editing}
          pending={pending}
          onCancelContext={handleCancelContext}
          onSubmitted={handleSubmitted}
          onSubmit={handleSubmit}
        />
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null)
        }}
        title="حذف پیام"
        description="متن پیام پنهان می‌شود اما سابقه آن در گفتگو باقی می‌ماند."
        confirmLabel="حذف پیام"
        isPending={mutations.remove.isPending}
        onConfirm={async () => {
          if (!deleteTarget) return
          try {
            await mutations.remove.mutateAsync(deleteTarget.id)
            setDeleteTarget(null)
            toast.success("پیام حذف شد.")
          } catch (error) {
            toast.error(
              getConversationErrorMessage(
                error,
                "حذف پیام انجام نشد."
              )
            )
          }
        }}
      />
    </>
  )

  if (embedded) {
    return (
      <div
        id="conversation"
        className="conversation-panel flex h-full min-h-0 min-w-0 flex-col overflow-hidden"
      >
        {content}
      </div>
    )
  }

  return (
    <SurfaceCard
      id="conversation"
      className="conversation-panel flex scroll-mt-24 min-w-0 flex-col overflow-hidden"
    >
      {content}
    </SurfaceCard>
  )
}
