import type { StatusTone } from "@/components/shared/StatusBadge"
import { formatJalaliDate, formatJalaliDateTime } from "@/lib/date/jalali"

import type {
  ExecutionCase,
  ExecutionCaseStatus,
  ExecutionChecklistItem,
  ExecutionPipeline,
  ExecutionPriority,
  ExecutionStage,
  ExecutionStageOutcome,
  ExecutionTransition,
} from "./types"

const PERSIAN_DIGITS = "۰۱۲۳۴۵۶۷۸۹"
const ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩"

export function toLatinDigits(value: string) {
  return value
    .replace(/[۰-۹]/g, (digit) => String(PERSIAN_DIGITS.indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String(ARABIC_DIGITS.indexOf(digit)))
}

export function normalizeExecutionCodeInput(value: string) {
  return toLatinDigits(value)
    .toUpperCase()
    .replace(/[^A-Z0-9_\s-]/g, "")
    .trimStart()
    .replace(/\s+/g, "_")
    .replace(/^_+/g, "")
}

export function normalizeIntegerInput(value: string) {
  return toLatinDigits(value).replace(/\D/g, "")
}

export const EXECUTION_CASE_STATUS_LABELS: Record<ExecutionCaseStatus, string> = {
  ACTIVE: "فعال",
  ON_HOLD: "متوقف",
  COMPLETED: "تکمیل‌شده",
  CANCELLED: "لغوشده",
}

export const EXECUTION_CASE_STATUS_TONES: Record<ExecutionCaseStatus, StatusTone> = {
  ACTIVE: "success",
  ON_HOLD: "warning",
  COMPLETED: "primary",
  CANCELLED: "error",
}

export const EXECUTION_PRIORITY_LABELS: Record<ExecutionPriority, string> = {
  LOW: "کم",
  MEDIUM: "متوسط",
  HIGH: "زیاد",
  STRATEGIC: "راهبردی",
}

export const EXECUTION_OUTCOME_LABELS: Record<ExecutionStageOutcome, string> = {
  COMPLETED: "تکمیل",
  CANCELLED: "لغو",
}

export const EXECUTION_HISTORY_ACTION_LABELS: Record<string, string> = {
  created: "ایجاد پرونده",
  updated: "ویرایش پرونده",
  assigned: "واگذاری پرونده",
  "stage-changed": "تغییر مرحله",
  "status-changed": "تغییر وضعیت",
  "note-added": "ثبت یادداشت",
  "checklist-added": "افزودن آیتم چک‌لیست",
  "checklist-changed": "تغییر وضعیت چک‌لیست",
  "task-linked": "اتصال تسک",
}

export const EXECUTION_CASE_STATUS_OPTIONS: readonly ExecutionCaseStatus[] = [
  "ACTIVE",
  "ON_HOLD",
  "COMPLETED",
  "CANCELLED",
]

export function formatExecutionDate(value?: string | null) {
  if (!value) return "—"
  return formatJalaliDate(value) || "—"
}

export function formatExecutionDateTime(value?: string | null) {
  if (!value) return "—"
  return formatJalaliDateTime(value) || "—"
}

export function isExecutionCaseClosed(status?: ExecutionCaseStatus | null) {
  return status === "COMPLETED" || status === "CANCELLED"
}

export function isExecutionCaseReceipt(
  value: unknown
): value is { id: string; revision: number } {
  return (
    typeof value === "object" &&
    value !== null &&
    "id" in value &&
    "revision" in value &&
    !("title" in value)
  )
}

export function hasExecutionPermission(
  permissions: readonly string[] | undefined,
  permission: string
) {
  return Boolean(permissions?.includes(permission))
}

export function canCreateExecutionCase(
  permissions: readonly string[] | undefined,
  opportunity: {
    archivedAt?: string | null
    stage?: { isTerminal?: boolean; terminalType?: string | null } | null
  }
) {
  if (!permissions) return false
  const eligible =
    !opportunity.archivedAt &&
    opportunity.stage?.isTerminal === true &&
    opportunity.stage?.terminalType === "WON"
  return (
    eligible &&
    permissions.includes("execution-case:view") &&
    permissions.includes("execution-case:create") &&
    permissions.includes("execution-pipeline:view") &&
    permissions.includes("opportunity:view")
  )
}

export function requiredIncompleteChecklist(
  checklist: readonly ExecutionChecklistItem[] | undefined
) {
  return (checklist ?? []).filter(
    (item) => item.isRequired && !item.isCompleted
  ).length
}

export interface AvailableExecutionTransition {
  transition: ExecutionTransition
  toStage: ExecutionStage
  requiresNote: boolean
  requiresCompletionSummary: boolean
  cancelsCase: boolean
}

export function getAvailableExecutionTransitions(
  executionCase: Pick<ExecutionCase, "status" | "stageId">,
  pipeline: Pick<ExecutionPipeline, "stages" | "transitions"> | null | undefined,
  permissions: readonly string[] | undefined
): AvailableExecutionTransition[] {
  if (!pipeline || executionCase.status !== "ACTIVE") return []
  const stages = new Map(pipeline.stages.map((stage) => [stage.id, stage]))
  const fromStage = stages.get(executionCase.stageId)
  if (!fromStage || fromStage.outcome) return []

  return pipeline.transitions
    .filter(
      (transition) =>
        transition.isActive &&
        transition.fromStageId === executionCase.stageId
    )
    .flatMap((transition) => {
      const toStage = stages.get(transition.toStageId)
      if (!toStage || !toStage.isActive) return []
      if (toStage.outcome && !permissions?.includes("execution-case:close")) {
        return []
      }
      return [
        {
          transition,
          toStage,
          requiresNote: transition.requireNote || toStage.outcome === "CANCELLED",
          requiresCompletionSummary: toStage.outcome === "COMPLETED",
          cancelsCase: toStage.outcome === "CANCELLED",
        },
      ]
    })
}

export function requiresChecklistCompletion(
  executionCase: Pick<ExecutionCase, "stage" | "checklist">,
  target: Pick<ExecutionStage, "outcome" | "requireChecklist">
) {
  return (
    executionCase.stage.requireChecklist ||
    target.requireChecklist ||
    target.outcome === "COMPLETED"
  )
}

export function executionPipelineIssues(
  pipeline: Pick<ExecutionPipeline, "stages" | "transitions">
) {
  const issues = new Set<string>()
  const stages = pipeline.stages ?? []
  const transitions = pipeline.transitions ?? []
  const active = stages.filter((stage) => stage.isActive)
  const initial = active.filter((stage) => stage.isInitial)

  if (initial.length !== 1) {
    issues.add("دقیقاً یک مرحله آغازین فعال لازم است.")
  } else if (initial[0].outcome) {
    issues.add("مرحله آغازین نباید مرحله پایانی باشد.")
  }
  if (!active.some((stage) => stage.outcome === "COMPLETED")) {
    issues.add("حداقل یک مرحله تکمیل فعال تعریف کنید.")
  }

  const stageMap = new Map(stages.map((stage) => [stage.id, stage]))
  const edges = transitions.filter((transition) => transition.isActive)
  for (const edge of edges) {
    const from = stageMap.get(edge.fromStageId)
    const to = stageMap.get(edge.toStageId)
    if (!from || !from.isActive || from.outcome) {
      issues.add("مسیر فعال باید از مرحله فعال و غیرپایانی شروع شود.")
    }
    if (!to || !to.isActive) {
      issues.add("مسیر فعال نباید به مرحله غیرفعال متصل باشد.")
    }
  }

  if (initial.length === 1 && !initial[0].outcome) {
    const walk = (seeds: string[], reverse = false) => {
      const seen = new Set(seeds)
      let changed = true
      while (changed) {
        changed = false
        for (const edge of edges) {
          const from = reverse ? edge.toStageId : edge.fromStageId
          const to = reverse ? edge.fromStageId : edge.toStageId
          if (seen.has(from) && !seen.has(to)) {
            seen.add(to)
            changed = true
          }
        }
      }
      return seen
    }
    const reachable = walk([initial[0].id])
    const closable = walk(
      active.filter((stage) => stage.outcome).map((stage) => stage.id),
      true
    )
    if (active.some((stage) => !reachable.has(stage.id))) {
      issues.add("همه مراحل فعال باید از مرحله آغازین قابل دسترسی باشند.")
    }
    if (active.some((stage) => !closable.has(stage.id))) {
      issues.add("همه مراحل فعال باید مسیری تا یک مرحله پایانی داشته باشند.")
    }
  }

  return [...issues]
}

export function executionHistoryActionLabel(action: string) {
  return EXECUTION_HISTORY_ACTION_LABELS[action] ?? action
}
