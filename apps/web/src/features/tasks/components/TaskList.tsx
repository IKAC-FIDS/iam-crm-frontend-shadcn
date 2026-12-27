import { Bell, Building2, CalendarClock, Eye, ListChecks, ListTree, Pencil, Pin, PinOff, RefreshCcw, Trash2, UserRoundCog } from "lucide-react"
import { useNavigate } from "react-router-dom"

import { EmptyState } from "@/components/shared/EmptyState"
import { EntityCard, type EntityBadgeDescriptor, type EntityMetadataDescriptor, type EntityPersonDescriptor } from "@/components/shared/EntityCard"
import type { EntityAction } from "@/components/shared/EntityRowActions"
import { IdentityAvatar } from "@/components/shared/IdentityAvatar"
import { uiText } from "@/config/uiText"
import { formatJalaliDateTime, localDayKey, localDayLabel } from "@/lib/date/jalali"
import { Button } from "@workspace/ui/components/button"

import type { Task, TaskUser } from "../types/task.types"
import { isTaskOverdue, taskContextLabel, taskPriorityLabel, taskPriorityTone, taskReviewStatusLabel, taskReviewStatusTone, taskStatusLabel, taskStatusTone } from "../utils/taskFormatters"
import type { TaskDialogAction } from "./TaskActionsMenu"

export function TaskList({ tasks, pinnedTasks = [], canCreate, canUpdate, canAssign, canDelete, onCreate, onEdit, onAction, onTogglePin }: {
  tasks: Task[]
  pinnedTasks?: Task[]
  canCreate: boolean
  canUpdate: boolean
  canAssign: boolean
  canDelete: boolean
  onCreate: () => void
  onEdit: (task: Task) => void
  onAction: (task: Task, action: TaskDialogAction) => void
  onTogglePin?: (task: Task) => void
}) {
  const text = uiText.tasks
  const navigate = useNavigate()

  if (!tasks.length && !pinnedTasks.length) {
    return <EmptyState icon={ListChecks} title={text.empty.title} description={text.empty.description} action={canCreate ? <Button className="rounded-xl" onClick={onCreate}>{text.actions.create}</Button> : undefined} />
  }

  const groups = new Map<string, { label: string; items: Task[] }>()
  tasks.forEach((task) => {
    const key = task.createdAt ? localDayKey(task.createdAt) : "unknown"
    const label = task.createdAt
      ? localDayLabel(task.createdAt, uiText.common.relativeDays)
      : "بدون تاریخ"
    const group = groups.get(key)
    if (group) group.items.push(task)
    else groups.set(key, { label, items: [task] })
  })
  const orderedGroups = [...groups.entries()].sort(([left], [right]) => {
    if (left === "unknown") return 1
    if (right === "unknown") return -1
    return right.localeCompare(left)
  })
  orderedGroups.forEach(([, group]) => {
    group.items.sort((a, b) => createdAtTime(b) - createdAtTime(a))
  })

  function renderTask(task: Task) {
    const companyName = task.company?.brandName || task.company?.legalName || taskContextLabel(task)
    const assigneeName = task.assignedTo?.fullName || task.assignedTo?.email || text.labels.unassigned
    const people = taskPeople(task)
    const children = task.subtasks ?? []
    const resolved = children.filter((item) => item.status === "DONE" || item.status === "CANCELLED").length
    const badges: EntityBadgeDescriptor[] = [
      ...(isTaskOverdue(task)
        ? [{ id: "overdue", label: "سررسید گذشته", tone: "error" as const, dot: false }]
        : []),
      { id: "status", label: taskStatusLabel(task.status), tone: taskStatusTone(task.status) },
      { id: "priority", label: taskPriorityLabel(task.priority), tone: taskPriorityTone(task.priority), dot: false },
      { id: "review", label: taskReviewStatusLabel(task.reviewStatus), tone: taskReviewStatusTone(task.reviewStatus) },
    ]
    const metadata: EntityMetadataDescriptor[] = [
      {
        id: "due",
        label: text.table.dueAt,
        value: task.dueAt ? formatJalaliDateTime(task.dueAt) : text.labels.noDueDate,
        icon: CalendarClock,
        className: isTaskOverdue(task) ? "text-[var(--destructive-foreground)]" : undefined,
      },
    ]
    if (task.reminderAt) {
      metadata.push({ id: "reminder", label: text.table.reminderAt, value: formatJalaliDateTime(task.reminderAt), icon: Bell })
    }
    if (task.parentTaskId || children.length) {
      metadata.push({
        id: "subtasks",
        label: task.parentTaskId ? "ساختار کار" : "زیرکارها",
        value: task.parentTaskId ? "زیرکار" : `${resolved.toLocaleString("fa-IR")} انجام‌شده از ${children.length.toLocaleString("fa-IR")}`,
        icon: ListTree,
      })
    }
    const actions: EntityAction[] = [
      { id: "view", label: uiText.common.view, accessibleLabel: `مشاهده ${task.title}`, icon: Eye, onClick: () => navigate(`/tasks/${task.id}`) },
      { id: "pin", label: task.isPinned ? "برداشتن پین" : "پین کردن", accessibleLabel: `${task.isPinned ? "برداشتن پین" : "پین کردن"} ${task.title}`, icon: task.isPinned ? PinOff : Pin, onClick: () => onTogglePin?.(task), visible: Boolean(onTogglePin) },
      { id: "edit", label: text.actions.edit, icon: Pencil, onClick: () => onEdit(task), visible: canUpdate },
      { id: "assign", label: text.actions.assign, icon: UserRoundCog, onClick: () => onAction(task, "assign"), visible: canAssign },
      { id: "status", label: text.actions.changeStatus, icon: RefreshCcw, onClick: () => onAction(task, "status"), visible: canUpdate },
      { id: "delete", label: text.actions.delete, icon: Trash2, onClick: () => onAction(task, "delete"), visible: canDelete, variant: "danger" },
    ]

    return <EntityCard
      key={task.id}
      id={task.id}
      title={task.title}
      subtitle={<><span>{taskContextLabel(task)}</span>{task.description ? <span> · {task.description}</span> : null}</>}
      ariaLabel={`کار: ${task.title}`}
      accentColor={taskAccentColor(task.status)}
      onClick={() => navigate(`/tasks/${task.id}`)}
      logo={<IdentityAvatar name={companyName} mediaPath={task.company?.id ? `/companies/${task.company.id}/logo` : null} hasMedia={Boolean(task.company?.logoObjectKey)} mediaVersion={task.company?.logoObjectKey} fallbackIcon={<Building2 className="size-5" />} className="size-14 rounded-2xl text-lg" imageClassName="object-contain bg-[var(--app-surface)] p-1" />}
      badges={badges}
      owner={task.assignedTo ? {
        name: assigneeName,
        role: assignmentDescription(task),
        avatar: <IdentityAvatar name={assigneeName} mediaPath={`/users/${task.assignedTo.id}/avatar`} hasMedia={Boolean(task.assignedTo.avatarObjectKey)} mediaVersion={task.assignedTo.avatarObjectKey} className="size-10 rounded-full text-xs" />,
      } : null}
      people={people}
      ownerFallback={text.labels.unassigned}
      metadata={metadata}
      actions={actions}
      actionLabel="عملیات کار"
    />
  }

  return (
    <div className="grid min-w-0 gap-7">
      {pinnedTasks.length ? (
        <section className="min-w-0">
          <div className="mb-3 flex items-center gap-3">
            <h2 className="flex shrink-0 items-center gap-1.5 text-sm font-bold text-[var(--app-heading)]">
              <Pin aria-hidden="true" className="size-3.5" />
              پر اهمیت‌ها
            </h2>
            <span className="shrink-0 rounded-full bg-[var(--app-primary-soft)] px-2 py-0.5 text-[10px] font-bold text-[var(--app-primary)]">
              {pinnedTasks.length.toLocaleString("fa-IR")}
            </span>
            <div className="h-px min-w-0 flex-1 bg-[var(--app-divider)]" />
          </div>
          <div className="grid gap-2.5">{pinnedTasks.map(renderTask)}</div>
        </section>
      ) : null}
      {orderedGroups.map(([key, group]) => (
        <section key={key} className="min-w-0">
          <div className="mb-3 flex items-center gap-3">
            <h2 className="shrink-0 text-sm font-bold text-[var(--app-heading)]">
              {group.label}
            </h2>
            <div className="h-px min-w-0 flex-1 bg-[var(--app-divider)]" />
          </div>
          <div className="grid gap-2.5">{group.items.map(renderTask)}</div>
        </section>
      ))}
    </div>
  )
}

function taskPeople(task: Task): EntityPersonDescriptor[] {
  const people: EntityPersonDescriptor[] = []
  const add = (user: TaskUser | null | undefined, role: string) => {
    if (!user?.id) return
    const name = user.fullName || user.email || user.id
    people.push({
      id: `${role}:${user.id}`,
      name,
      roles: role,
      avatar: <IdentityAvatar name={name} mediaPath={`/users/${user.id}/avatar`} hasMedia={Boolean(user.avatarObjectKey)} mediaVersion={user.avatarObjectKey} className="size-9 rounded-full text-xs" />,
    })
  }

  add(task.createdBy, "ایجادکننده")
  add(task.assignedTo, "مجری")
  add(task.reviewer, "بازبین")
  for (const user of task.mentionedUsers ?? []) add(user, "منشن")

  return people
}

function createdAtTime(task: Task) {
  const value = new Date(task.createdAt).getTime()
  return Number.isNaN(value) ? 0 : value
}

function assignmentDescription(task: Task) {
  const teamName = task.team?.name || task.assignedTo?.team
  if (task.assignmentScope === "TEAM") {
    return teamName ? `واگذاری به تیم ${teamName}` : "واگذاری به تیم"
  }
  if (task.assignmentScope === "ORGANIZATION") {
    return teamName ? `${teamName} · واگذاری سازمانی` : "واگذاری در سطح سازمان"
  }
  return teamName ? `${teamName} · مسئول مستقیم` : "واگذاری مستقیم به این کاربر"
}

function taskAccentColor(status: Task["status"]) {
  return {
    TODO: "var(--warning)",
    IN_PROGRESS: "var(--info)",
    DONE: "var(--success)",
    CANCELLED: "var(--destructive)",
  }[status]
}
