import { memo, useEffect, useState } from "react"
import {
  Bot,
  Download,
  FileText,
  Image as ImageIcon,
  MoreHorizontal,
  Pencil,
  Reply,
  Trash2,
} from "lucide-react"

import { Button } from "@workspace/ui/components/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@workspace/ui/components/dropdown-menu"
import { cn } from "@workspace/ui/lib/utils"

import { IdentityAvatar } from "@/components/shared/IdentityAvatar"
import { StatusBadge } from "@/components/shared/StatusBadge"
import { api } from "@/lib/api"
import {
  downloadAttachment,
  previewAttachment,
} from "@/lib/attachmentFiles"
import { getApiErrorMessage } from "@/lib/apiResponse"
import { toast } from "sonner"

import type { ConversationMessage } from "../types/conversation.types"
import {
  formatConversationDateTime,
  formatConversationFileSize,
} from "../utils/conversationFormat"

const referencePath = (
  type: "COMPANY" | "OPPORTUNITY" | "TASK" | "MEETING",
  id: string
) =>
  ({
    COMPANY: `/companies/${id}`,
    OPPORTUNITY: `/opportunities/${id}`,
    TASK: `/tasks/${id}`,
    MEETING: `/meetings/${id}`,
  })[type]

export type ConversationMessageItemProps = {
  message: ConversationMessage
  currentUserId?: string
  canModerate: boolean
  answered: boolean
  groupedWithPrevious: boolean
  onReply: (message: ConversationMessage) => void
  onEdit: (message: ConversationMessage) => void
  onDelete: (message: ConversationMessage) => void
}

function MessageAttachment({
  attachment,
}: {
  attachment: ConversationMessage["attachments"][number]
}) {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const isImage = Boolean(attachment.mimeType?.startsWith("image/"))
  const name = attachment.originalFileName || attachment.name

  useEffect(() => {
    if (!isImage) return undefined
    let active = true
    let objectUrl: string | null = null
    api
      .get<Blob>(`/attachments/${attachment.id}/preview`, {
        responseType: "blob",
      })
      .then((response) => {
        if (!active) return
        objectUrl = URL.createObjectURL(response.data)
        setPreviewUrl(objectUrl)
      })
      .catch(() => {
        if (active) setPreviewUrl(null)
      })
    return () => {
      active = false
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [attachment.id, isImage])

  async function openPreview() {
    try {
      await previewAttachment(attachment.id)
    } catch (error) {
      toast.error(getApiErrorMessage(error, "نمایش فایل انجام نشد."))
    }
  }

  async function download() {
    try {
      await downloadAttachment(attachment.id, name)
    } catch (error) {
      toast.error(getApiErrorMessage(error, "دریافت فایل انجام نشد."))
    }
  }

  if (isImage) {
    return (
      <div className="flex max-w-full items-center gap-1 rounded-xl border border-[var(--app-divider)] bg-[var(--app-surface)] pe-1 text-xs shadow-[var(--app-shadow-card)]">
        <button
          type="button"
          onClick={() => void openPreview()}
          className="group flex min-w-0 items-center gap-2 rounded-xl p-1.5 text-start transition-colors hover:bg-[var(--app-background)]"
          aria-label={`پیش‌نمایش تصویر ${name}`}
        >
          <span className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-lg bg-[var(--app-background)] text-[var(--app-text-secondary)]">
            {previewUrl ? (
              <img
                src={previewUrl}
                alt=""
                className="size-full object-cover"
              />
            ) : (
              <ImageIcon className="size-4" aria-hidden="true" />
            )}
          </span>
          <span className="min-w-0">
            <span className="block max-w-44 truncate text-[11px] font-semibold text-[var(--app-heading)]">
              {name}
            </span>
            <span className="block text-[10px] text-[var(--app-text-secondary)]">
              {formatConversationFileSize(attachment.sizeBytes) || "تصویر"}
            </span>
          </span>
        </button>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          className="size-7 shrink-0 rounded-lg"
          aria-label={`دانلود ${name}`}
          onClick={() => void download()}
        >
          <Download className="size-3.5" aria-hidden="true" />
        </Button>
      </div>
    )
  }

  return (
    <div className="flex max-w-full items-center gap-1 rounded-xl border border-[var(--app-divider)] bg-[var(--app-surface)] pe-1 text-xs shadow-[var(--app-shadow-card)]">
      <button
        type="button"
        onClick={() => void download()}
        className="flex min-w-0 items-center gap-2 rounded-xl p-2 text-start hover:bg-[var(--app-background)]"
        title={name}
      >
        <FileText
          className="size-4 shrink-0 text-[var(--app-primary)]"
          aria-hidden="true"
        />
        <span className="min-w-0">
          <span className="block max-w-48 truncate text-[11px] font-semibold text-[var(--app-heading)]">
            {name}
          </span>
          {formatConversationFileSize(attachment.sizeBytes) ? (
            <span className="block text-[10px] text-[var(--app-text-secondary)]">
              {formatConversationFileSize(attachment.sizeBytes)}
            </span>
          ) : null}
        </span>
      </button>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        className="size-7 shrink-0 rounded-lg"
        aria-label={`دانلود ${name}`}
        onClick={() => void download()}
      >
        <Download className="size-3.5" aria-hidden="true" />
      </Button>
    </div>
  )
}

export const ConversationMessageItem = memo(function ConversationMessageItem({
  message,
  currentUserId,
  canModerate,
  answered,
  groupedWithPrevious,
  onReply,
  onEdit,
  onDelete,
}: ConversationMessageItemProps) {
  const assistantMessage = message.senderType === "ASSISTANT"
  const deleted = Boolean(message.deletedAt)
  const question = message.type === "QUESTION"
  const authorName = assistantMessage
    ? "دستیار CRM"
    : message.author?.fullName || "کاربر"
  const canReply = !deleted && !assistantMessage
  const canManage =
    !deleted &&
    !assistantMessage &&
    (message.authorId === currentUserId || canModerate)
  const hasActions = canReply || canManage

  return (
    <article
      aria-label={`پیام ${authorName}`}
      className={cn(
        "collab-message group relative flex min-w-0 items-start gap-2 px-1",
        groupedWithPrevious ? "mt-0.5" : "mt-2"
      )}
    >
      {assistantMessage ? (
        <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-full bg-[var(--app-primary-soft)] text-[var(--app-primary)]">
          <Bot className="size-4" aria-hidden="true" />
        </span>
      ) : groupedWithPrevious ? (
        <span className="size-8 shrink-0" aria-hidden="true" />
      ) : (
        <IdentityAvatar
          name={authorName}
          mediaPath={`/users/${message.author?.id}/avatar`}
          hasMedia={Boolean(message.author?.avatarObjectKey)}
          mediaVersion={message.author?.avatarObjectKey}
          className="mt-0.5 size-8 rounded-full text-[11px]"
        />
      )}

      <div className="min-w-0 flex-1">
        <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
          {!groupedWithPrevious ? (
            <strong className="truncate text-xs font-bold text-[var(--app-heading)]">
              {authorName}
            </strong>
          ) : null}
          <time
            dateTime={message.createdAt}
            title={formatConversationDateTime(message.createdAt)}
            className="text-[10px] text-[var(--app-text-secondary)] tabular-nums"
          >
            {formatConversationDateTime(message.createdAt)}
          </time>
          {message.editedAt ? (
            <StatusBadge size="xs" tone="neutral" dot={false}>
              ویرایش‌شده
            </StatusBadge>
          ) : null}
          {assistantMessage ? (
            <StatusBadge size="xs" tone="info" dot={false}>
              AI
            </StatusBadge>
          ) : null}
          {message.botStatus === "FAILED" ? (
            <StatusBadge size="xs" tone="danger">
              پاسخ دستیار ناموفق بود
            </StatusBadge>
          ) : null}
          {message.localStatus === "SENDING" ? (
            <StatusBadge size="xs" tone="neutral">
              در حال ارسال
            </StatusBadge>
          ) : null}
        </div>

        <div
          className={cn(
            "mt-1 w-fit max-w-full rounded-2xl border px-3 py-2",
            assistantMessage
              ? "border-[var(--app-divider)] bg-[var(--app-background)]/85"
              : question
                ? "border-[var(--warning)]/45 border-s-[3px] border-s-[var(--warning)] bg-[var(--warning-light)]/25"
                : "border-[var(--app-divider)]/80 bg-[var(--app-surface)]/85",
            deleted && "border-dashed opacity-80"
          )}
        >
          {message.parentMessage ? (
            <div className="mb-2 rounded-lg border-s-2 border-[var(--app-primary)] bg-[var(--app-background)]/80 px-2 py-1.5 text-[11px] break-words whitespace-pre-wrap text-[var(--app-text-secondary)]">
              <span className="font-bold text-[var(--app-heading)]">
                {message.parentMessage.author.fullName}:{" "}
              </span>
              {message.parentMessage.body}
            </div>
          ) : null}
          <p
            className={cn(
              "text-sm leading-6 break-words whitespace-pre-wrap",
              deleted
                ? "text-[var(--app-text-secondary)] italic"
                : "text-[var(--app-text-primary)]"
            )}
          >
            {deleted ? "این پیام حذف شده است." : message.body}
          </p>
        </div>

        {question || message.type === "ANSWER" ? (
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            {question ? (
              canReply ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-auto gap-1.5 rounded-full p-0 text-[0.6875rem] font-semibold hover:bg-transparent"
                  aria-label="پاسخ به پرسش"
                  title="برای پاسخ دادن کلیک کنید"
                  onClick={() => onReply(message)}
                >
                  <StatusBadge size="xs" tone="warning" dot={false}>
                    پرسش
                  </StatusBadge>
                  <StatusBadge
                    size="xs"
                    tone={answered ? "success" : "warning"}
                  >
                    {answered ? "پاسخ داده شد" : "نیازمند پاسخ"}
                  </StatusBadge>
                </Button>
              ) : (
                <>
                  <StatusBadge size="xs" tone="warning" dot={false}>
                    پرسش
                  </StatusBadge>
                  <StatusBadge
                    size="xs"
                    tone={answered ? "success" : "warning"}
                  >
                    {answered ? "پاسخ داده شد" : "نیازمند پاسخ"}
                  </StatusBadge>
                </>
              )
            ) : canReply ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-6 gap-1.5 rounded-full bg-[var(--info-light)] px-2 py-0.5 text-[0.6875rem] font-semibold text-[var(--info)] ring-1 ring-[var(--info)]/15 ring-inset hover:bg-[var(--info-light)]/80"
                aria-label="پاسخ به این پیام"
                title="پاسخ به این پیام"
                onClick={() => onReply(message)}
              >
                <span
                  className="size-1.5 shrink-0 rounded-full bg-current opacity-75"
                  aria-hidden="true"
                />
                پاسخ
              </Button>
            ) : (
              <StatusBadge size="xs" tone="info" dot>
                پاسخ
              </StatusBadge>
            )}
          </div>
        ) : null}

        {message.references?.length ? (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {message.references.map((reference) => (
              <a
                key={reference.id}
                href={referencePath(
                  reference.referenceType,
                  reference.referenceId
                )}
                className="max-w-full truncate rounded-full border border-[var(--app-divider)] bg-[var(--app-surface)] px-2 py-0.5 text-[10px] font-medium text-[var(--app-primary)] hover:bg-[var(--app-primary-soft)]"
              >
                {reference.labelSnapshot}
              </a>
            ))}
          </div>
        ) : null}

        {message.attachments?.length ? (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {message.attachments.map((attachment) => (
              <MessageAttachment
                key={attachment.id}
                attachment={attachment}
              />
            ))}
          </div>
        ) : null}
      </div>

      {hasActions ? (
        <div className="collab-hover-actions mt-0.5 shrink-0">
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  className="size-7 rounded-lg"
                  aria-label="عملیات پیام"
                />
              }
            >
              <MoreHorizontal className="size-4" aria-hidden="true" />
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              dir="rtl"
              className="min-w-40 rounded-xl"
            >
              {canReply ? (
                <DropdownMenuItem
                  className="text-xs"
                  onClick={() => onReply(message)}
                >
                  <Reply className="size-3.5" aria-hidden="true" />
                  پاسخ به پیام
                </DropdownMenuItem>
              ) : null}
              {canManage ? (
                <>
                  <DropdownMenuItem
                    className="text-xs"
                    onClick={() => onEdit(message)}
                  >
                    <Pencil className="size-3.5" aria-hidden="true" />
                    ویرایش پیام
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    variant="destructive"
                    className="text-xs"
                    onClick={() => onDelete(message)}
                  >
                    <Trash2 className="size-3.5" aria-hidden="true" />
                    حذف پیام
                  </DropdownMenuItem>
                </>
              ) : null}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      ) : null}
    </article>
  )
})
