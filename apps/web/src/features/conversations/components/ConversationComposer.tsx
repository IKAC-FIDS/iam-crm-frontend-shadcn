import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react"
import {
  AtSign,
  Bot,
  Loader2,
  Paperclip,
  Search,
  Send,
  X,
} from "lucide-react"
import { useQuery } from "@tanstack/react-query"
import { toast } from "sonner"

import { Button } from "@workspace/ui/components/button"
import { Input } from "@workspace/ui/components/input"

import { useAuthStore } from "@/store/authStore"
import { useDebouncedValue } from "@/lib/useDebouncedValue"

import {
  getConversationMentionOptions,
  uploadConversationAttachment,
} from "../api/conversations.api"
import type {
  ConversationEntityType,
  ConversationMentionOption,
  ConversationMessage,
  ConversationMessageType,
} from "../types/conversation.types"
import { getConversationErrorMessage } from "../utils/conversationErrors"
import {
  MessageReferencePicker,
  type DraftReference,
} from "./MessageReferencePicker"

export type ComposerSubmitPayload = {
  body: string
  type: ConversationMessageType
  replyTo: ConversationMessage | null
  editing: ConversationMessage | null
  mentionedUserIds: string[]
  references: DraftReference[]
  attachmentIds: string[]
  botMode: boolean
}

export type ConversationComposerProps = {
  entityType: ConversationEntityType
  entityId: string
  replyTo: ConversationMessage | null
  editing: ConversationMessage | null
  pending: boolean
  onCancelContext: () => void
  onSubmitted: () => void
  onSubmit: (payload: ComposerSubmitPayload) => Promise<unknown>
}

export function ConversationComposer({
  entityType,
  entityId,
  replyTo,
  editing,
  pending,
  onCancelContext,
  onSubmitted,
  onSubmit,
}: ConversationComposerProps) {
  const user = useAuthStore((state) => state.user)
  const [body, setBody] = useState(editing?.body ?? "")
  const [type, setType] = useState<"COMMENT" | "QUESTION">("COMMENT")
  const [mentionSearch, setMentionSearch] = useState("")
  const [mentionOpen, setMentionOpen] = useState(false)
  const [mentionedUsers, setMentionedUsers] = useState<
    ConversationMentionOption[]
  >([])
  const [references, setReferences] = useState<DraftReference[]>([])
  const [attachments, setAttachments] = useState<
    Array<{
      id: string
      name: string
      originalFileName?: string | null
      mimeType?: string | null
      sizeBytes?: number | null
    }>
  >([])
  const [uploading, setUploading] = useState(false)
  const [botMode, setBotMode] = useState(false)
  const [uploadError, setUploadError] = useState("")
  const [submitError, setSubmitError] = useState("")
  const composer = useRef<HTMLTextAreaElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const debouncedMentionSearch = useDebouncedValue(mentionSearch, 250)
  const isChannel = entityType === "COLLABORATION_CHANNEL"
  const mentionChannelId = isChannel ? entityId : undefined
  const mentionOptions = useQuery({
    queryKey: [
      "conversation-mention-options",
      mentionChannelId ?? null,
      debouncedMentionSearch,
    ],
    queryFn: () =>
      getConversationMentionOptions(debouncedMentionSearch, mentionChannelId),
    enabled: mentionOpen && !editing,
    staleTime: 30_000,
  })
  const textareaId = `conversation-${entityType}-${entityId}`

  useEffect(() => {
    if (editing || replyTo) composer.current?.focus()
  }, [editing, replyTo])

  const mentionChoices = useMemo(() => {
    const options = mentionOptions.data ?? []
    return options
      .filter(
        (option) =>
          option.id !== user?.id &&
          !mentionedUsers.some((selected) => selected.id === option.id)
      )
      .map((option) => ({
        id: option.id,
        label: option.fullName,
        secondary: option.email || undefined,
      }))
  }, [mentionOptions.data, mentionedUsers, user?.id])

  const rawValue = body.trim()
  const inlineBot = isChannel && /^\/bot(?:\s+|$)/i.test(rawValue)
  const useBot = botMode || inlineBot
  const composerText = (
    inlineBot ? rawValue.replace(/^\/bot(?:\s+|$)/i, "") : rawValue
  ).trim()
  const composerBotRequested = useBot
  const canSubmit = composerBotRequested
    ? Boolean(composerText)
    : Boolean(composerText || attachments.length)
  const submitting = pending || uploading

  function resetComposer() {
    setBody("")
    setType("COMMENT")
    setMentionedUsers([])
    setMentionSearch("")
    setMentionOpen(false)
    setReferences([])
    setAttachments([])
    setUploadError("")
    setSubmitError("")
    setBotMode(false)
  }

  function cancelContext() {
    onCancelContext()
    setBody("")
    setMentionedUsers([])
    setMentionSearch("")
    setMentionOpen(false)
    setBotMode(false)
    composer.current?.focus()
  }

  async function uploadFiles(files: FileList | null) {
    if (!files?.length || !isChannel) return
    setUploading(true)
    setUploadError("")
    try {
      for (const file of Array.from(files)) {
        const uploaded = await uploadConversationAttachment(entityId, file)
        setAttachments((current) => [...current, uploaded])
      }
    } catch (error) {
      const message = getConversationErrorMessage(
        error,
        "بارگذاری فایل انجام نشد."
      )
      setUploadError(message)
      toast.error(message)
    } finally {
      setUploading(false)
      if (fileInputRef.current) fileInputRef.current.value = ""
    }
  }

  async function submit() {
    if (!canSubmit || submitting) return
    setSubmitError("")
    try {
      await onSubmit({
        body: composerText,
        type,
        replyTo,
        editing,
        mentionedUserIds: mentionedUsers.map((item) => item.id),
        references,
        attachmentIds: attachments.map((item) => item.id),
        botMode: useBot,
      })
      resetComposer()
      onSubmitted()
      composer.current?.focus()
    } catch (error) {
      const message = getConversationErrorMessage(
        error,
        useBot
          ? "دستیار CRM موقتاً پاسخ‌گو نیست."
          : editing
            ? "ویرایش پیام انجام نشد."
            : "ثبت پیام انجام نشد."
      )
      setSubmitError(message)
      toast.error(message)
    }
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Escape" && botMode) {
      event.preventDefault()
      setBotMode(false)
    }
    if (
      event.key === "Enter" &&
      !event.shiftKey &&
      !event.nativeEvent.isComposing &&
      !body.match(/\/([a-z]*)(?:\s+([^\n]*))?$/i)
    ) {
      event.preventDefault()
      if (!submitting) void submit()
    }
  }

  return (
    <div className="flex-none px-3 pb-3 sm:px-4 sm:pb-4">
      <div className="rounded-2xl border border-[var(--app-divider)] bg-[var(--app-surface)] p-3 shadow-[var(--app-shadow-card)]">
      {botMode ? (
        <div className="mb-2 flex items-center justify-between gap-2 rounded-lg bg-[var(--app-primary-soft)] px-2.5 py-1.5 text-[11px] font-bold text-[var(--app-primary)]">
          <span className="flex items-center gap-1.5">
            <Bot className="size-3.5" aria-hidden="true" />
            دستیار CRM فعال است
          </span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 rounded-lg px-2 text-[11px]"
            onClick={() => setBotMode(false)}
          >
            انصراف
          </Button>
        </div>
      ) : null}

      {replyTo || editing ? (
        <div className="mb-2 flex items-center justify-between gap-2 rounded-lg bg-[var(--app-primary-soft)] px-2.5 py-1.5 text-[11px]">
          <span className="line-clamp-1">
            {editing
              ? "ویرایش پیام"
              : `پاسخ به ${replyTo?.author?.fullName || "پیام"}`}
          </span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 rounded-lg px-2 text-[11px]"
            onClick={cancelContext}
          >
            انصراف
          </Button>
        </div>
      ) : null}

      <div className="mb-2 flex flex-wrap items-center gap-1.5" role="toolbar" aria-label="ابزار نگارش پیام">
        {!replyTo && !editing ? (
          <div
            role="group"
            aria-label="نوع پیام"
            className="inline-flex rounded-xl border border-[var(--app-divider)] bg-[var(--app-background)] p-0.5"
          >
            {(
              [
                ["COMMENT", "یادداشت"],
                ["QUESTION", "پرسش"],
              ] as const
            ).map(([value, label]) => (
              <Button
                key={value}
                type="button"
                size="sm"
                variant="ghost"
                aria-pressed={type === value}
                className={`h-7 rounded-md px-2 text-[11px] ${
                  type === value
                    ? "bg-[var(--app-primary-soft)] text-[var(--app-primary)] hover:bg-[var(--app-primary-soft)]"
                    : "text-[var(--app-text-secondary)] hover:bg-[var(--app-background)] hover:text-[var(--app-heading)]"
                }`}
                onClick={() => setType(value)}
              >
                {label}
              </Button>
            ))}
          </div>
        ) : null}

        {!editing ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 gap-1 rounded-lg px-2 text-[11px]"
            aria-label="افزودن فرد به منشن‌های پیام"
            aria-pressed={mentionOpen}
            aria-expanded={mentionOpen}
            aria-controls="conversation-mention-panel"
            title="منشن کردن همکار (@)"
            onClick={() => setMentionOpen((value) => !value)}
          >
            <AtSign className="size-3.5" aria-hidden="true" />
            <span aria-hidden="true">@</span>
          </Button>
        ) : null}

        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-7 gap-1 rounded-lg px-2 text-[11px]"
          aria-label="افزودن ارجاع"
          title="ارجاع به شرکت، فرصت، کار یا جلسه (/)"
          onClick={() => {
            setBody((value) =>
              `${value}${value && !value.endsWith(" ") ? " " : ""}/`
            )
            composer.current?.focus()
          }}
        >
          <span aria-hidden="true">/</span>
          <span>ارجاع</span>
        </Button>

        {isChannel && !editing ? (
          <>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 gap-1 rounded-lg px-2 text-[11px]"
              aria-label="پیوست فایل"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
            >
              {uploading ? (
                <Loader2
                  className="size-3.5 animate-spin motion-reduce:animate-none"
                  aria-hidden="true"
                />
              ) : (
                <Paperclip className="size-3.5" aria-hidden="true" />
              )}
              <span>پیوست</span>
            </Button>
            <input
              ref={fileInputRef}
              type="file"
              multiple
              className="hidden"
              aria-label="انتخاب فایل برای پیوست"
              disabled={uploading}
              onChange={(event) => void uploadFiles(event.target.files)}
            />
            <Button
              type="button"
              variant={botMode ? "default" : "ghost"}
              size="sm"
              className={`h-7 gap-1 rounded-lg px-2 text-[11px] ${
                botMode
                  ? ""
                  : "text-[var(--app-text-secondary)] hover:bg-[var(--app-background)] hover:text-[var(--app-heading)]"
              }`}
              aria-label="دستیار CRM"
              aria-pressed={botMode}
              onClick={() => {
                const next = !botMode
                setBotMode(next)
                if (next) onCancelContext()
              }}
            >
              <Bot className="size-3.5" aria-hidden="true" />
              <span title="دستیار CRM">دستیار</span>
            </Button>
          </>
        ) : null}
      </div>

      {mentionOpen && !editing ? (
        <div
          id="conversation-mention-panel"
          className="mb-2 grid gap-2 rounded-xl border border-[var(--app-divider)] bg-[var(--app-surface)] p-2"
        >
          <div className="relative">
            <Search
              className="pointer-events-none absolute end-2.5 top-1/2 size-3.5 -translate-y-1/2 text-[var(--app-icon-muted)]"
              aria-hidden="true"
            />
            <Input
              value={mentionSearch}
              onChange={(event) => setMentionSearch(event.target.value)}
              placeholder="جست‌وجوی همکار برای منشن..."
              aria-label="جست‌وجوی همکار برای منشن"
              className="h-9 rounded-lg pe-8 text-xs"
            />
          </div>
          <div className="grid max-h-40 gap-1 overflow-y-auto">
            {mentionOptions.isLoading && !mentionChoices.length ? (
              <p className="py-3 text-center text-[11px] text-[var(--app-text-secondary)]">
                در حال دریافت افراد...
              </p>
            ) : mentionChoices.length ? (
              mentionChoices.map((option) => (
                <Button
                  key={option.id}
                  type="button"
                  variant="ghost"
                  className="h-auto justify-start gap-2 rounded-lg px-2 py-1.5 text-start"
                  onClick={() => {
                    const selected = (mentionOptions.data ?? []).find(
                      (item) => item.id === option.id
                    )
                    if (selected) {
                      setMentionedUsers((current) => [...current, selected])
                      setMentionSearch("")
                      setMentionOpen(false)
                    }
                  }}
                >
                  <span className="min-w-0">
                    <span className="block truncate text-xs font-semibold">
                      {option.label}
                    </span>
                    {option.secondary ? (
                      <span className="block truncate text-[10px] text-[var(--app-text-secondary)]">
                        {option.secondary}
                      </span>
                    ) : null}
                  </span>
                </Button>
              ))
            ) : (
              <p className="py-3 text-center text-[11px] text-[var(--app-text-secondary)]">
                کاربری پیدا نشد.
              </p>
            )}
          </div>
          <p className="text-[11px] leading-5 text-[var(--app-text-secondary)]">
            افراد منشن‌شده علاوه بر مسئولان مرتبط، اعلان این پیام را دریافت
            می‌کنند.
          </p>
        </div>
      ) : null}

      {submitError ? (
        <p
          role="alert"
          className="mb-2 rounded-lg border border-[var(--destructive)]/25 bg-[var(--destructive-soft)] px-2.5 py-1.5 text-[11px] text-[var(--destructive-foreground)]"
        >
          {submitError}
        </p>
      ) : null}

      {uploadError ? (
        <p
          role="alert"
          className="mb-2 rounded-lg border border-[var(--destructive)]/25 bg-[var(--destructive-soft)] px-2.5 py-1.5 text-[11px] text-[var(--destructive-foreground)]"
        >
          {uploadError}
        </p>
      ) : null}

      {mentionedUsers.length ? (
        <div
          className="mb-2 flex flex-wrap gap-1.5"
          aria-label="افراد منشن‌شده"
        >
          {mentionedUsers.map((mentionedUser) => (
            <span
              key={mentionedUser.id}
              className="inline-flex items-center gap-1 rounded-full bg-[var(--app-primary-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--app-primary)]"
            >
              <AtSign className="size-3" aria-hidden="true" />
              {mentionedUser.fullName}
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="size-4 rounded-full p-0 hover:bg-[var(--app-background)]"
                aria-label={`حذف منشن ${mentionedUser.fullName}`}
                onClick={() =>
                  setMentionedUsers((current) =>
                    current.filter((item) => item.id !== mentionedUser.id)
                  )
                }
              >
                <X className="size-3" aria-hidden="true" />
              </Button>
            </span>
          ))}
        </div>
      ) : null}

      {references.length ? (
        <div className="mb-2 flex flex-wrap gap-1.5">
          {references.map((reference) => (
            <Button
              key={`${reference.type}:${reference.id}`}
              type="button"
              variant="ghost"
              size="sm"
              className="h-6 rounded-full bg-[var(--app-primary-soft)] px-2 text-[11px] font-semibold text-[var(--app-primary)] hover:bg-[var(--app-primary-soft)]"
              onClick={() =>
                setReferences((items) =>
                  items.filter((item) => item !== reference)
                )
              }
            >
              {reference.label} ×
            </Button>
          ))}
        </div>
      ) : null}

      {attachments.length || uploading ? (
        <div className="mb-2 flex flex-wrap gap-1.5">
          {attachments.map((attachment) => (
            <Button
              key={attachment.id}
              type="button"
              variant="ghost"
              size="sm"
              className="h-6 rounded-full border border-[var(--app-divider)] px-2 text-[11px]"
              onClick={() =>
                setAttachments((items) =>
                  items.filter((item) => item.id !== attachment.id)
                )
              }
            >
              {attachment.originalFileName || attachment.name} ×
            </Button>
          ))}
          {uploading ? (
            <span className="inline-flex items-center gap-1 px-1 text-[11px] text-[var(--app-text-secondary)]">
              <Loader2
                className="size-3.5 animate-spin motion-reduce:animate-none"
                aria-hidden="true"
              />
              در حال آپلود...
            </span>
          ) : null}
        </div>
      ) : null}

      <div className="relative">
        <MessageReferencePicker
          body={body}
          botEnabled={isChannel}
          onBot={(token) => {
            if (!isChannel) return
            setBotMode(true)
            onCancelContext()
            const inlineQuestion = /^\/bot/i.test(token)
              ? token.replace(/^\/bot\s*/i, "")
              : ""
            setBody((value) => {
              return `${value.slice(0, Math.max(0, value.length - token.length))}${inlineQuestion}`
            })
            composer.current?.focus()
          }}
          onCommand={(command, token) => {
            setBody(
              (value) =>
                `${value.slice(0, Math.max(0, value.length - token.length))}/${command} `
            )
          }}
          onSelect={(reference, token) => {
            setReferences((items) =>
              items.some(
                (item) =>
                  item.type === reference.type && item.id === reference.id
              )
                ? items
                : [...items, reference]
            )
            setBody((value) =>
              value.slice(0, Math.max(0, value.length - token.length))
            )
            composer.current?.focus()
          }}
        />
        <label className="sr-only" htmlFor={textareaId}>
          متن پیام
        </label>
        <textarea
          ref={composer}
          id={textareaId}
          rows={2}
          maxLength={4000}
          value={body}
          onChange={(event) => {
            setBody(event.target.value)
            if (submitError) setSubmitError("")
          }}
          onKeyDown={handleKeyDown}
          placeholder={
            editing
              ? "متن پیام را ویرایش کنید..."
              : replyTo
                ? "پاسخ خود را بنویسید..."
                : botMode
                  ? "پرسش خود را از دستیار CRM بنویسید..."
                  : "یادداشت یا پرسش خود را بنویسید..."
          }
          className="min-h-[56px] w-full resize-none border-0 bg-transparent px-0 py-1 text-sm leading-6 outline-none focus-visible:ring-0"
        />
      </div>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[var(--app-text-secondary)]">
          <span className="tabular-nums">
            {body.length.toLocaleString("fa-IR")} از ۴۰۰۰
          </span>
          <span className="hidden sm:inline">
            Enter ارسال · Shift+Enter خط جدید
          </span>
        </div>
        <Button
          type="button"
          className="h-9 gap-1.5 rounded-xl px-4 text-xs"
          disabled={!canSubmit || submitting}
          onClick={() => void submit()}
        >
          {composerBotRequested && pending ? (
            <Loader2
              className="size-3.5 animate-spin motion-reduce:animate-none"
              aria-hidden="true"
            />
          ) : (
            <Send className="size-3.5" aria-hidden="true" />
          )}
          {composerBotRequested && pending
            ? "دستیار CRM در حال بررسی..."
            : pending
              ? editing
                ? "در حال ذخیره..."
                : "در حال ثبت..."
              : editing
                ? "ذخیره"
                : "ارسال"}
        </Button>
      </div>
      </div>
    </div>
  )
}
