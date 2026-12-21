import type { ReactNode } from "react"

import { StatusBadge } from "@/components/shared/StatusBadge"

import type {
  ExecutionCaseStatus,
  ExecutionStage,
  ExecutionStageOutcome,
} from "../types"
import {
  EXECUTION_CASE_STATUS_LABELS,
  EXECUTION_CASE_STATUS_TONES,
  EXECUTION_OUTCOME_LABELS,
  EXECUTION_PRIORITY_LABELS,
} from "../utils"

export function ExecutionStatusBadge({
  status,
}: {
  status: ExecutionCaseStatus
}) {
  return (
    <StatusBadge tone={EXECUTION_CASE_STATUS_TONES[status]}>
      {EXECUTION_CASE_STATUS_LABELS[status]}
    </StatusBadge>
  )
}

export function ExecutionStageBadge({
  stage,
}: {
  stage: Pick<ExecutionStage, "name" | "color" | "outcome">
}) {
  return (
    <StatusBadge
      tone={
        stage.outcome === "COMPLETED"
          ? "success"
          : stage.outcome === "CANCELLED"
            ? "error"
            : "primary"
      }
      color={stage.outcome ? undefined : stage.color || undefined}
      size="xs"
    >
      {stage.name}
    </StatusBadge>
  )
}

export function ExecutionPriorityLabel({
  priority,
}: {
  priority: keyof typeof EXECUTION_PRIORITY_LABELS
}) {
  return <span>{EXECUTION_PRIORITY_LABELS[priority]}</span>
}

export function ExecutionOutcomeBadge({
  outcome,
}: {
  outcome: ExecutionStageOutcome
}) {
  return (
    <StatusBadge tone={outcome === "COMPLETED" ? "success" : "error"} size="xs">
      {EXECUTION_OUTCOME_LABELS[outcome]}
    </StatusBadge>
  )
}

export function ExecutionPermissionNotice({
  children = "دسترسی لازم برای مشاهده این بخش را ندارید.",
}: {
  children?: ReactNode
}) {
  return (
    <p className="rounded-xl border border-[var(--warning)]/20 bg-[var(--warning-light)] p-3 text-xs leading-6 text-[var(--app-text-secondary)]">
      {children}
    </p>
  )
}

export function ExecutionDetailField({
  label,
  children,
  wide = false,
}: {
  label: ReactNode
  children: ReactNode
  wide?: boolean
}) {
  return (
    <div
      className={`rounded-xl border border-[var(--app-divider)] bg-[var(--app-background)]/55 p-3 ${wide ? "sm:col-span-2" : ""}`}
    >
      <dt className="text-[0.6875rem] text-[var(--app-text-secondary)]">{label}</dt>
      <dd className="mt-1 min-w-0 text-xs leading-6 font-medium break-words text-[var(--app-heading)]">
        {children || "—"}
      </dd>
    </div>
  )
}
