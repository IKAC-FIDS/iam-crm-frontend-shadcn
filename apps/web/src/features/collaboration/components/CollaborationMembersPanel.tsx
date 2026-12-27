import { useMemo, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import {
  MoreHorizontal,
  Search,
  Trash2,
  UserPlus,
} from "lucide-react"
import { toast } from "sonner"

import { Button } from "@workspace/ui/components/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@workspace/ui/components/dropdown-menu"
import { Input } from "@workspace/ui/components/input"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@workspace/ui/components/popover"

import { ConfirmDialog } from "@/components/shared/ConfirmDialog"
import { ErrorState } from "@/components/shared/ErrorState"
import { IdentityAvatar } from "@/components/shared/IdentityAvatar"
import { LoadingState } from "@/components/shared/LoadingState"
import { StatusBadge } from "@/components/shared/StatusBadge"
import { SurfaceCard } from "@/components/shared/SurfaceCard"
import { getApiErrorMessage } from "@/lib/apiResponse"
import { formatJalaliDateTime } from "@/lib/date/jalali"
import { useDebouncedValue } from "@/lib/useDebouncedValue"
import { getConversationMentionOptions } from "@/features/conversations/api/conversations.api"

import {
  useCollaborationMembers,
  useCollaborationMutations,
} from "../hooks/useCollaboration"
import type { CollaborationMember } from "../types/collaboration.types"

const roleRank: Record<CollaborationMember["role"], number> = {
  OWNER: 0,
  ADMIN: 1,
  MEMBER: 2,
}
const roleLabels: Record<CollaborationMember["role"], string> = {
  OWNER: "مالک",
  ADMIN: "مدیر",
  MEMBER: "عضو",
}
const presenceLabels: Record<CollaborationMember["presence"], string> = {
  ONLINE: "آنلاین",
  AWAY: "غایب",
  OFFLINE: "آفلاین",
}
const numberFormatter = new Intl.NumberFormat("fa-IR", {
  maximumFractionDigits: 0,
})

function sortMembers(members: CollaborationMember[]) {
  return [...members].sort((left, right) => {
    const leftOnline = left.presence === "ONLINE" ? 0 : 1
    const rightOnline = right.presence === "ONLINE" ? 0 : 1
    if (leftOnline !== rightOnline) return leftOnline - rightOnline
    const leftRole = roleRank[left.role] ?? 9
    const rightRole = roleRank[right.role] ?? 9
    if (leftRole !== rightRole) return leftRole - rightRole
    return left.user.fullName.localeCompare(
      right.user.fullName,
      "fa"
    )
  })
}

export function CollaborationMembersPanel({
  channelId,
  canManage,
  currentUserId,
  className,
}: {
  channelId: string
  canManage: boolean
  currentUserId?: string
  className?: string
}) {
  const members = useCollaborationMembers(channelId, Boolean(channelId))
  const mutations = useCollaborationMutations()
  const [search, setSearch] = useState("")
  const [addOpen, setAddOpen] = useState(false)
  const [addSearch, setAddSearch] = useState("")
  const [addPending, setAddPending] = useState(false)
  const [removeTarget, setRemoveTarget] =
    useState<CollaborationMember | null>(null)
  const [removePending, setRemovePending] = useState(false)
  const debouncedAddSearch = useDebouncedValue(addSearch, 250)

  const addOptions = useQuery({
    queryKey: [
      "collaboration",
      "member-options",
      channelId,
      debouncedAddSearch,
    ],
    queryFn: () => getConversationMentionOptions(debouncedAddSearch),
    enabled: Boolean(channelId && canManage && addOpen),
    staleTime: 30_000,
  })

  const rows = useMemo(() => {
    const list = members.data?.data ?? []
    const query = search.trim().toLowerCase()
    const filtered = query
      ? list.filter(
          (member) =>
            member.user.fullName.toLowerCase().includes(query) ||
            member.user.email?.toLowerCase().includes(query)
        )
      : list
    return sortMembers(filtered)
  }, [members.data?.data, search])
  const allMembers = members.data?.data ?? []
  const onlineCount = allMembers.filter(
    (member) => member.presence === "ONLINE"
  ).length

  if (!channelId) {
    return (
      <SurfaceCard className="p-5 text-center text-xs text-[var(--app-text-secondary)]">
        کانالی انتخاب نشده است.
      </SurfaceCard>
    )
  }

  async function addMember(userId: string) {
    setAddPending(true)
    try {
      await mutations.addMember.mutateAsync({ channelId, userId })
      toast.success("عضو به کانال اضافه شد.")
      setAddOpen(false)
      setAddSearch("")
    } catch (error) {
      toast.error(
        getApiErrorMessage(error, "افزودن عضو انجام نشد.")
      )
    } finally {
      setAddPending(false)
    }
  }

  async function removeMember() {
    if (!removeTarget) return
    setRemovePending(true)
    try {
      await mutations.removeMember.mutateAsync({
        channelId,
        userId: removeTarget.userId,
      })
      toast.success("عضو از کانال حذف شد.")
      setRemoveTarget(null)
    } catch (error) {
      toast.error(
        getApiErrorMessage(error, "حذف عضو انجام نشد.")
      )
    } finally {
      setRemovePending(false)
    }
  }

  const addCandidateOptions = (addOptions.data ?? [])
    .filter(
      (option) =>
        !allMembers.some((member) => member.userId === option.id)
    )
    .map((option) => ({
      id: option.id,
      fullName: option.fullName,
      email: option.email || undefined,
    }))

  return (
    <SurfaceCard
      className={`flex min-h-0 flex-col overflow-hidden ${className ?? ""}`}
    >
      <div className="border-b border-[var(--app-divider)] p-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-[var(--app-heading)]">
              اعضای کانال
            </h2>
            <p className="mt-0.5 text-[11px] text-[var(--app-text-secondary)] tabular-nums">
              {numberFormatter.format(allMembers.length)} عضو
              {allMembers.length ? ` · ${numberFormatter.format(onlineCount)} آنلاین` : ""}
            </p>
          </div>
          {canManage ? (
            <Popover open={addOpen} onOpenChange={setAddOpen}>
              <PopoverTrigger
                render={
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-8 gap-1 rounded-lg px-2 text-[11px]"
                    aria-label="افزودن عضو"
                  />
                }
              >
                <UserPlus className="size-3.5" aria-hidden="true" />
                افزودن
              </PopoverTrigger>
              <PopoverContent
                align="end"
                dir="rtl"
                className="w-72 rounded-xl p-2"
              >
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute end-2.5 top-1/2 size-3.5 -translate-y-1/2 text-[var(--app-icon-muted)]"
                    aria-hidden="true"
                  />
                  <Input
                    value={addSearch}
                    onChange={(event) => setAddSearch(event.target.value)}
                    placeholder="جست‌وجوی نام یا ایمیل..."
                    aria-label="جست‌وجوی عضو برای افزودن"
                    className="h-9 rounded-lg pe-8 text-xs"
                  />
                </div>
                <div className="max-h-52 overflow-y-auto">
                  {addOptions.isLoading && !addCandidateOptions.length ? (
                    <p className="p-3 text-center text-[11px] text-[var(--app-text-secondary)]">
                      در حال دریافت کاربران...
                    </p>
                  ) : addCandidateOptions.length ? (
                    <div className="grid gap-1">
                      {addCandidateOptions.map((option) => (
                        <Button
                          key={option.id}
                          type="button"
                          variant="ghost"
                          className="h-auto w-full flex-col items-start gap-0 rounded-lg px-2 py-1.5 text-start"
                          disabled={addPending}
                          onClick={() => void addMember(option.id)}
                        >
                          <span className="block truncate text-xs font-semibold">
                            {option.fullName}
                          </span>
                          {option.email ? (
                            <span className="block truncate text-[10px] text-[var(--app-text-secondary)]">
                              {option.email}
                            </span>
                          ) : null}
                        </Button>
                      ))}
                    </div>
                  ) : (
                    <p className="p-3 text-center text-[11px] text-[var(--app-text-secondary)]">
                      کاربری برای افزودن پیدا نشد.
                    </p>
                  )}
                </div>
              </PopoverContent>
            </Popover>
          ) : null}
        </div>
        <div className="relative mt-2">
          <Search
            className="pointer-events-none absolute end-2.5 top-1/2 size-3.5 -translate-y-1/2 text-[var(--app-icon-muted)]"
            aria-hidden="true"
          />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="جست‌وجوی عضو..."
            aria-label="جست‌وجوی اعضا"
            className="h-8 rounded-lg pe-8 text-xs"
          />
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-2">
        {members.isLoading ? (
          <LoadingState rows={4} />
        ) : members.isError ? (
          <ErrorState
            title="دریافت اعضای کانال ناموفق بود"
            description="لطفاً دوباره تلاش کنید."
            retryLabel="تلاش دوباره"
            onRetry={() => void members.refetch()}
          />
        ) : rows.length ? (
          <div className="grid gap-1">
            {rows.map((member) => {
              const isSelf = member.userId === currentUserId
              return (
                <div
                  key={member.userId}
                  className="collab-message group flex items-start gap-2 rounded-lg px-1.5 py-1.5 hover:bg-[var(--app-background)]"
                >
                  <span className="relative shrink-0">
                    <IdentityAvatar
                      name={member.user.fullName}
                      mediaPath={`/users/${member.user.id}/avatar`}
                      hasMedia={Boolean(member.user.avatarObjectKey)}
                      mediaVersion={member.user.avatarObjectKey}
                      className="size-8 rounded-xl text-[11px]"
                    />
                    <span
                      title={presenceLabels[member.presence]}
                      className={`absolute -end-0.5 -bottom-0.5 size-2.5 rounded-full border-2 border-[var(--app-surface)] ${
                        member.presence === "ONLINE"
                          ? "bg-[var(--success)]"
                          : member.presence === "AWAY"
                            ? "bg-[var(--warning)]"
                            : "bg-[var(--text-muted)]"
                      }`}
                      aria-hidden="true"
                    />
                    <span className="sr-only">
                      {presenceLabels[member.presence]}
                    </span>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex min-w-0 flex-wrap items-center gap-1">
                      <span
                        className="truncate text-xs font-semibold text-[var(--app-heading)]"
                        title={member.user.fullName}
                      >
                        {member.user.fullName}
                      </span>
                      {isSelf ? (
                        <StatusBadge size="xs" tone="neutral" dot={false}>
                          شما
                        </StatusBadge>
                      ) : null}
                      {member.role !== "MEMBER" ? (
                        <StatusBadge size="xs" tone="info" dot={false}>
                          {roleLabels[member.role]}
                        </StatusBadge>
                      ) : null}
                    </span>
                    {member.presence === "OFFLINE" &&
                    member.user.lastSeenAt ? (
                      <span className="mt-0.5 block truncate text-[10px] text-[var(--app-text-secondary)]">
                        آخرین بازدید:{" "}
                        {formatJalaliDateTime(member.user.lastSeenAt)}
                      </span>
                    ) : null}
                  </span>
                  {canManage && member.role !== "OWNER" ? (
                    <div className="collab-hover-actions shrink-0">
                      <DropdownMenu>
                        <DropdownMenuTrigger
                          render={
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-sm"
                              className="size-7 rounded-lg"
                              aria-label={`عملیات عضو ${member.user.fullName}`}
                            />
                          }
                        >
                          <MoreHorizontal
                            className="size-3.5"
                            aria-hidden="true"
                          />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent
                          align="end"
                          dir="rtl"
                          className="min-w-36 rounded-xl"
                        >
                          <DropdownMenuItem
                            variant="destructive"
                            className="text-xs"
                            onClick={() => setRemoveTarget(member)}
                          >
                            <Trash2
                              className="size-3.5"
                              aria-hidden="true"
                            />
                            حذف عضو
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  ) : null}
                </div>
              )
            })}
          </div>
        ) : (
          <div className="p-5 text-center text-xs text-[var(--app-text-secondary)]">
            {search.trim()
              ? "عضوی با این مشخصات پیدا نشد."
              : "هنوز عضوی در این کانال نیست."}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(removeTarget)}
        onOpenChange={(open) => {
          if (!open && !removePending) setRemoveTarget(null)
        }}
        title={`حذف ${removeTarget?.user.fullName ?? "عضو"} از کانال؟`}
        description="این عضو دیگر به گفتگوهای این کانال دسترسی نخواهد داشت و می‌توانید بعداً او را دوباره اضافه کنید."
        confirmLabel="حذف عضو"
        tone="danger"
        isPending={removePending}
        onConfirm={() => removeMember()}
      />
    </SurfaceCard>
  )
}
