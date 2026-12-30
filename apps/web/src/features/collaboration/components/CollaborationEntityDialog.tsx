import { useState } from "react"
import { Hash, MessageCircleMore } from "lucide-react"
import { Button } from "@workspace/ui/components/button"
import { Input } from "@workspace/ui/components/input"
import { NativeSelect } from "@workspace/ui/components/native-select"
import { Textarea } from "@workspace/ui/components/textarea"
import { ResponsiveModal } from "@/components/shared/ResponsiveModal"
import type {
  CollaborationTopicCategory,
  CollaborationVisibility,
} from "../types/collaboration.types"
import {
  COLLABORATION_CATEGORY_LABELS,
  getCollaborationCategoryLabel,
} from "../utils/collaborationModel"

export type CollaborationDialogValue = {
  name: string
  description?: string
  category?: CollaborationTopicCategory
  visibility?: CollaborationVisibility
  topicId?: string
}

export function CollaborationEntityDialog({
  open,
  mode,
  initial,
  defaultTopicId,
  lockedCategory,
  topicOptions = [],
  pending,
  onClose,
  onSubmit,
}: {
  open: boolean
  mode: "topic" | "channel"
  initial?: CollaborationDialogValue
  defaultTopicId?: string
  lockedCategory?: CollaborationTopicCategory
  topicOptions?: Array<{
    id: string
    name: string
    category: CollaborationTopicCategory
  }>
  pending?: boolean
  onClose: () => void
  onSubmit: (value: CollaborationDialogValue) => void
}) {
  const [name, setName] = useState(initial?.name ?? "")
  const [description, setDescription] = useState(initial?.description ?? "")
  const [category, setCategory] = useState<CollaborationTopicCategory>(
    lockedCategory ?? initial?.category ?? "INTERNAL"
  )
  const [visibility, setVisibility] = useState<CollaborationVisibility>(
    initial?.visibility ?? "PUBLIC"
  )
  const [topicId, setTopicId] = useState(
    initial?.topicId ?? defaultTopicId ?? topicOptions[0]?.id ?? ""
  )
  const editing = Boolean(initial)
  return (
    <ResponsiveModal
      open={open}
      onClose={onClose}
      icon={mode === "topic" ? MessageCircleMore : Hash}
      size="sm"
      title={`${editing ? "ویرایش" : "ایجاد"} ${mode === "topic" ? "موضوع" : "کانال"}`}
      description={
        mode === "topic" && !editing
          ? "یک کانال عمومی اولیه به‌صورت خودکار ساخته می‌شود."
          : undefined
      }
    >
      <div className="grid gap-4">
        <label className="grid gap-1.5 text-sm font-bold">
          نام
          <Input
            value={name}
            onChange={(event) => setName(event.target.value)}
            autoFocus
            maxLength={mode === "topic" ? 120 : 80}
            placeholder={
              mode === "topic" && lockedCategory === "TECHNICAL"
                ? "مثلاً PQC یا سامانه احراز هویت"
                : undefined
            }
            className="h-11 rounded-xl bg-[var(--app-background)]"
          />
        </label>
        <label className="grid gap-1.5 text-sm font-bold">
          توضیحات{" "}
          <span className="font-normal text-[var(--app-text-secondary)]">
            (اختیاری)
          </span>
          <Textarea
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            maxLength={500}
            className="min-h-24 rounded-xl bg-[var(--app-background)]"
          />
        </label>
        {mode === "topic" ? (
          lockedCategory ? (
            <p className="text-xs text-[var(--app-text-secondary)]">
              دسته موضوع:{" "}
              <span className="font-semibold text-[var(--app-heading)]">
                {COLLABORATION_CATEGORY_LABELS[lockedCategory]}
              </span>
            </p>
          ) : (
            <fieldset className="grid gap-2">
              <legend className="mb-1 text-sm font-bold">دسته موضوع</legend>
              <div className="flex gap-2">
                {(["TENDER", "INTERNAL"] as const).map((value) => (
                  <Button
                    key={value}
                    type="button"
                    variant={category === value ? "default" : "outline"}
                    onClick={() => setCategory(value)}
                  >
                    {COLLABORATION_CATEGORY_LABELS[value]}
                  </Button>
                ))}
              </div>
            </fieldset>
          )
        ) : (
          <>
            <fieldset className="grid gap-2">
              <legend className="mb-1 text-sm font-bold">سطح مشاهده</legend>
              <div className="flex gap-2">
                {(["PUBLIC", "PRIVATE"] as const).map((value) => (
                  <Button
                    key={value}
                    type="button"
                    variant={visibility === value ? "default" : "outline"}
                    onClick={() => setVisibility(value)}
                  >
                    {value === "PUBLIC" ? "عمومی" : "خصوصی"}
                  </Button>
                ))}
              </div>
            </fieldset>
            {topicOptions.length ? (
              <label className="grid gap-1.5 text-sm font-bold">
                موضوع والد
                <NativeSelect
                  aria-label="موضوع والد"
                  value={topicId}
                  onChange={(event) => setTopicId(event.target.value)}
                  className="rounded-xl bg-[var(--app-background)]"
                >
                  {topicOptions.map((topic) => (
                    <option key={topic.id} value={topic.id}>
                      {topic.name} (
                      {getCollaborationCategoryLabel(topic.category)})
                    </option>
                  ))}
                </NativeSelect>
              </label>
            ) : null}
          </>
        )}
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            انصراف
          </Button>
          <Button
            disabled={!name.trim() || pending}
            onClick={() =>
              onSubmit({
                name: name.trim(),
                description: description.trim() || undefined,
                ...(mode === "topic"
                  ? { category }
                  : {
                      visibility,
                      ...(topicId ? { topicId } : {}),
                    }),
              })
            }
          >
            {editing ? "ذخیره تغییرات" : "ایجاد"}
          </Button>
        </div>
      </div>
    </ResponsiveModal>
  )
}
