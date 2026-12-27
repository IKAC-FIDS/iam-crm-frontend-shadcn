import { useMemo, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import {
  Crown,
  MoreHorizontal,
  Search,
  ShieldCheck,
  Trash2,
  UserPlus,
  UserRound,
  X,
} from "lucide-react"
import { toast } from "sonner"

import { Button } from "@workspace/ui/components/button"
import { Checkbox } from "@workspace/ui/components/checkbox"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@workspace/ui/components/dropdown-menu"
import { Input } from "@workspace/ui/components/input"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@workspace/ui/components/popover"
import { cn } from "@workspace/ui/lib/utils"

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
import type {
  CollaborationMember,
  CollaborationRole,
} from "../types/collaboration.types"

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
    return left.user.fullName.localeCompare(right.user.fullName, "fa")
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
  const [selectedAddIds, setSelectedAddIds] = useState<string[]>([])
  const [rolePendingUserId, setRolePendingUserId] = useState<string | null>(
    null
  )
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

  async function addSelectedMembers() {
    if (!selectedAddIds.length) return
    setAddPending(true)
    try {
      const result = await mutations.addMembers.mutateAsync({
        channelId,
        userIds: selectedAddIds,
      })
      const added = result?.addedUserIds?.length ?? selectedAddIds.length
      const skipped = result?.skippedUserIds?.length ?? 0
      if (added === 1 && !skipped) {
        toast.success("عضو به کانال اضافه شد.")
      } else if (added > 0) {
        toast.success(
          `${numberFormatter.format(added)} عضو به کانال اضافه شد${
            skipped
              ? `؛ ${numberFormatter.format(skipped)} عضو از قبل عضو بود`
              : ""
          }.`
        )
      } else {
        toast.success("اعضای انتخاب‌شده از قبل عضو کانال بودند.")
      }
      setAddOpen(false)
      setAddSearch("")
      setSelectedAddIds([])
    } catch (error) {
      toast.error(getApiErrorMessage(error, "افزودن عضو انجام نشد."))
    } finally {
      setAddPending(false)
    }
  }

  async function changeMemberRole(
    member: CollaborationMember,
    role: CollaborationRole
  ) {
    setRolePendingUserId(member.userId)
    try {
      await mutations.updateMemberRole.mutateAsync({
        channelId,
        userId: member.userId,
        role,
      })
      toast.success("نقش عضو تغییر کرد.")
    } catch (error) {
      toast.error(
        getApiErrorMessage(
          error,
          member.role === "OWNER"
            ? "نقش آخرین مالک قابل تغییر نیست."
            : "تغییر نقش عضو انجام نشد."
        )
      )
    } finally {
      setRolePendingUserId(null)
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
      toast.error(getApiErrorMessage(error, "حذف عضو انجام نشد."))
    } finally {
      setRemovePending(false)
    }
  }

  const allAddOptions = addOptions.data ?? []
  const addCandidateOptions = allAddOptions
    .filter(
      (option) =>
        !allMembers.some((member) => member.userId === option.id)
    )
    .map((option) => ({
      id: option.id,
      fullName: option.fullName,
      email: option.email || undefined,
    }))
  const selectedAddNames = selectedAddIds.map(
    (id) => allAddOptions.find((option) => option.id === id)?.fullName ?? id
  )

  function handleAddOpenChange(open: boolean) {
    setAddOpen(open)
    if (!open) {
      setAddSearch("")
      setSelectedAddIds([])
    }
  }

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
              {allMembers.length
                ? ` · ${numberFormatter.format(onlineCount)} آنلاین`
                : ""}
            </p>
          </div>
          {canManage ? (
            <Popover open={addOpen} onOpenChange={handleAddOpenChange}>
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
                className="w-80 rounded-2xl p-2.5"
              >
                <p className="mb-2 text-xs font-bold text-[var(--app-heading)]">
                  افزودن عضو
                </p>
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
                    className="h-9 rounded-xl pe-8 text-xs"
                  />
                </div>
                {selectedAddIds.length ? (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {selectedAddNames.map((name, index) => (
                      <span
                        key={selectedAddIds[index]}
                        className="inline-flex items-center gap-1 rounded-full bg-[var(--app-primary-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--app-primary)]"
                      >
                        {name}
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          className="size-4 rounded-full p-0 hover:bg-[var(--app-surface)]"
                          aria-label={`حذف ${name} از انتخاب`}
                          onClick={() =>
                            setSelectedAddIds((current) =>
                              current.filter(
                                (id) => id !== selectedAddIds[index]
                              )
                            )
                          }
                        >
                          <X className="size-2.5" aria-hidden="true" />
                        </Button>
                      </span>
                    ))}
                  </div>
                ) : null}
                <div className="mt-2 max-h-56 overflow-y-auto overscroll-contain">
                  {addOptions.isLoading && !addCandidateOptions.length ? (
                    <p className="p-3 text-center text-[11px] text-[var(--app-text-secondary)]">
                      در حال دریافت کاربران...
                    </p>
                  ) : addCandidateOptions.length ? (
                    <div className="grid gap-0.5">
                      {addCandidateOptions.map((option) => {
                        const selected = selectedAddIds.includes(option.id)
                        return (
                          <label
                            key={option.id}
                            className={cn(
                              "flex min-h-10 cursor-pointer items-center gap-2 rounded-xl px-2 py-1.5 transition-colors",
                              selected
                                ? "bg-[var(--app-primary-soft)]/60"
                                : "hover:bg-[var(--app-background)]"
                            )}
                          >
                            <Checkbox
                              checked={selected}
                              disabled={addPending}
                              aria-label={`انتخاب ${option.fullName}`}
                              onChange={() =>
                                setSelectedAddIds((current) =>
                                  current.includes(option.id)
                                    ? current.filter((id) => id !== option.id)
                                    : [...current, option.id]
                                )
                              }
                            />
                            <span className="grid size-7 shrink-0 place-items-center rounded-full bg-[var(--app-background)] text-[10px] font-bold text-[var(--app-primary)]">
                              {option.fullName.trim().slice(0, 1)}
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-xs font-semibold text-[var(--app-heading)]">
                                {option.fullName}
                              </span>
                              {option.email ? (
                                <span className="block truncate text-[10px] text-[var(--app-text-secondary)]">
                                  {option.email}
                                </span>
                              ) : null}
                            </span>
                          </label>
                        )
                      })}
                    </div>
                  ) : (
                    <p className="p-3 text-center text-[11px] text-[var(--app-text-secondary)]">
                      کاربری برای افزودن پیدا نشد.
                    </p>
                  )}
                </div>
                <div className="mt-2 border-t border-[var(--app-divider)] pt-2">
                  <Button
                    type="button"
                    size="sm"
                    className="h-9 w-full gap-1.5 rounded-xl text-xs"
                    disabled={!selectedAddIds.length || addPending}
                    onClick={() => void addSelectedMembers()}
                  >
                    <UserPlus className="size-3.5" aria-hidden="true" />
                    {addPending
                      ? "در حال افزودن..."
                      : selectedAddIds.length
                        ? `افزودن ${numberFormatter.format(selectedAddIds.length)} عضو انتخاب‌شده`
                        : "افزودن عضو"}
                  </Button>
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
            className="h-9 rounded-xl pe-8 text-xs"
          />
        </div>
        <div className="mt-2 flex h-8 items-center justify-between rounded-xl border border-[var(--app-divider)] bg-[var(--app-background)] px-2.5 text-[10px] text-[var(--app-text-secondary)]">
          <span>مرتب‌سازی: آنلاین‌ها، سپس نقش</span>
        </div>
      </div>

      <div className="app-scrollbar min-h-0 flex-1 overflow-y-auto p-2">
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
              const canRemove = member.role !== "OWNER"
              return (
                <div
                  key={member.userId}
                  className="collab-message group flex items-start gap-2 rounded-xl border border-transparent px-2 py-2 hover:border-[var(--app-divider)] hover:bg-[var(--app-background)]"
                >
                  <span className="relative shrink-0">
                    <IdentityAvatar
                      name={member.user.fullName}
                      mediaPath={`/users/${member.user.id}/avatar`}
                      hasMedia={Boolean(member.user.avatarObjectKey)}
                      mediaVersion={member.user.avatarObjectKey}
                      className="size-8 rounded-full text-[11px]"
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
                  {canManage ? (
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
                              disabled={rolePendingUserId === member.userId}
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
                          className="min-w-44 rounded-xl"
                        >
                          {member.role !== "OWNER" ? (
                            <DropdownMenuItem
                              className="text-xs"
                              onClick={() =>
                                void changeMemberRole(member, "OWNER")
                              }
                            >
                              <Crown
                                className="size-3.5"
                                aria-hidden="true"
                              />
                              انتقال مالکیت
                            </DropdownMenuItem>
                          ) : null}
                          {member.role !== "ADMIN" ? (
                            <DropdownMenuItem
                              className="text-xs"
                              onClick={() =>
                                void changeMemberRole(member, "ADMIN")
                              }
                            >
                              <ShieldCheck
                                className="size-3.5"
                                aria-hidden="true"
                              />
                              تبدیل به مدیر
                            </DropdownMenuItem>
                          ) : null}
                          {member.role !== "MEMBER" ? (
                            <DropdownMenuItem
                              className="text-xs"
                              onClick={() =>
                                void changeMemberRole(member, "MEMBER")
                              }
                            >
                              <UserRound
                                className="size-3.5"
                                aria-hidden="true"
                              />
                              تبدیل به عضو عادی
                            </DropdownMenuItem>
                          ) : null}
                          {canRemove ? (
                            <>
                              <DropdownMenuSeparator />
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
                            </>
                          ) : null}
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
