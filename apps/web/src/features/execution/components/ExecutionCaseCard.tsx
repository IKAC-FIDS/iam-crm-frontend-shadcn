import { isPast } from "date-fns"
import { CalendarClock, CheckSquare, UserRound, Users } from "lucide-react"
import { Link } from "react-router-dom"

import { SurfaceCard } from "@/components/shared/SurfaceCard"

import type { ExecutionCase } from "../types"
import {
  EXECUTION_PRIORITY_LABELS,
  formatExecutionDate,
  isExecutionCaseClosed,
} from "../utils"
import { ExecutionStageBadge, ExecutionStatusBadge } from "./ExecutionPrimitives"

export function ExecutionCaseCard({
  item,
  showPipeline = false,
  compact = false,
}: {
  item: ExecutionCase
  showPipeline?: boolean
  compact?: boolean
}) {
  const total = item.checklist?.length ?? 0
  const done = (item.checklist ?? []).filter((entry) => entry.isCompleted).length
  const company = item.opportunity?.company
  const closed = isExecutionCaseClosed(item.status)
  const overdue =
    !closed && Boolean(item.dueAt) && isPast(new Date(item.dueAt as string))

  return (
    <SurfaceCard className="min-w-0 overflow-hidden transition hover:border-[var(--app-primary)]/35 hover:shadow-[var(--app-shadow-card-hover)]">
      <Link
        to={`/execution/cases/${item.id}`}
        className="block min-w-0 p-3 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:p-4"
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <h3 className="min-w-0 flex-1 text-xs font-bold leading-5 break-words text-[var(--app-heading)] sm:text-sm">
            {item.title}
          </h3>
          <ExecutionStatusBadge status={item.status} />
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          {!compact ? (
            <ExecutionStageBadge stage={item.stage} />
          ) : null}
          {showPipeline ? (
            <span className="rounded-full bg-[var(--app-background)] px-2 py-0.5 text-[0.6875rem] text-[var(--app-text-secondary)]">
              {item.pipeline?.name}
            </span>
          ) : null}
          <span className="rounded-full bg-[var(--app-background)] px-2 py-0.5 text-[0.6875rem] text-[var(--app-text-secondary)]">
            اولویت: {EXECUTION_PRIORITY_LABELS[item.priority]}
          </span>
        </div>

        {company ? (
          <p className="mt-2 truncate text-xs text-[var(--app-text-secondary)]">
            {company.brandName || company.legalName}
          </p>
        ) : null}

        <div className="mt-3 grid gap-1.5 text-[0.6875rem] text-[var(--app-text-secondary)]">
          {item.owner || item.team ? (
            <span className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
              {item.owner ? (
                <span className="inline-flex min-w-0 items-center gap-1">
                  <UserRound className="size-3.5 shrink-0" />
                  <span className="truncate">{item.owner.fullName}</span>
                </span>
              ) : null}
              {item.team ? (
                <span className="inline-flex min-w-0 items-center gap-1">
                  <Users className="size-3.5 shrink-0" />
                  <span className="truncate">{item.team.name}</span>
                </span>
              ) : null}
            </span>
          ) : null}
          <span className="flex flex-wrap items-center justify-between gap-2">
            <span
              className={`inline-flex items-center gap-1 ${overdue ? "font-bold text-[var(--destructive-foreground)]" : ""}`}
            >
              <CalendarClock className="size-3.5" />
              {item.dueAt
                ? `${overdue ? "گذشته از موعد: " : "موعد تحویل: "}${formatExecutionDate(item.dueAt)}`
                : "موعد تحویل تعیین نشده"}
            </span>
            {total > 0 ? (
              <span className="inline-flex items-center gap-1">
                <CheckSquare className="size-3.5" />
                چک‌لیست {done.toLocaleString("fa-IR")} از {total.toLocaleString("fa-IR")}
              </span>
            ) : null}
          </span>
        </div>
      </Link>
    </SurfaceCard>
  )
}
