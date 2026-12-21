import type { PageParams } from "@/lib/listQuery"
import type { PaginatedResult } from "@/lib/pagination"

export type ExecutionPriority = "LOW" | "MEDIUM" | "HIGH" | "STRATEGIC"
export type ExecutionCaseStatus =
  | "ACTIVE"
  | "ON_HOLD"
  | "COMPLETED"
  | "CANCELLED"
export type ExecutionStageOutcome = "COMPLETED" | "CANCELLED"

export interface ExecutionNamedTeam {
  id: string
  name: string
  isActive?: boolean
}

export interface ExecutionNamedUser {
  id: string
  fullName: string
}

export interface ExecutionPipelineSummary {
  id: string
  code: string
  name: string
  isActive: boolean
}

export interface ExecutionStage {
  id: string
  organizationId?: string
  pipelineId?: string
  code: string
  name: string
  description?: string | null
  color?: string | null
  sortOrder: number
  isInitial: boolean
  isActive: boolean
  outcome: ExecutionStageOutcome | null
  maxDurationDays?: number | null
  requireChecklist: boolean
  createdAt?: string
  updatedAt?: string
}

export interface ExecutionTransition {
  id: string
  organizationId?: string
  pipelineId?: string
  fromStageId: string
  toStageId: string
  isActive: boolean
  requireNote: boolean
}

export interface ExecutionPipeline {
  id: string
  organizationId?: string
  code: string
  name: string
  description?: string | null
  isActive: boolean
  defaultTeamId?: string | null
  defaultTeam?: ExecutionNamedTeam | null
  revision: number
  createdAt?: string
  updatedAt?: string
  stages: ExecutionStage[]
  transitions: ExecutionTransition[]
}

export interface ExecutionChecklistItem {
  id: string
  organizationId?: string
  caseId?: string
  title: string
  isRequired: boolean
  isCompleted: boolean
  completedById?: string | null
  completedAt?: string | null
  sortOrder: number
}

export interface ExecutionCaseOpportunity {
  id: string
  title: string
  company: {
    id: string
    legalName: string
    brandName?: string | null
  }
}

export interface ExecutionCase {
  id: string
  organizationId?: string
  opportunityId: string
  pipelineId: string
  stageId: string
  title: string
  description?: string | null
  scopeOfWork?: string | null
  location?: string | null
  customerContact?: string | null
  priority: ExecutionPriority
  status: ExecutionCaseStatus
  holdReason?: string | null
  completionSummary?: string | null
  ownerId?: string | null
  teamId?: string | null
  plannedStartAt?: string | null
  dueAt?: string | null
  completedAt?: string | null
  stageEnteredAt: string
  createdById?: string
  revision: number
  createdAt: string
  updatedAt?: string
  pipeline: ExecutionPipelineSummary
  stage: ExecutionStage
  opportunity: ExecutionCaseOpportunity
  owner?: ExecutionNamedUser | null
  team?: ExecutionNamedTeam | null
  checklist: ExecutionChecklistItem[]
}

export interface ExecutionCaseReceipt {
  id: string
  revision: number
}

export type ExecutionCaseMutationResult = ExecutionCase | ExecutionCaseReceipt

export interface ExecutionCaseFilters {
  search?: string
  pipelineId?: string
  stageId?: string
  opportunityId?: string
  companyId?: string
  ownerId?: string
  teamId?: string
  status?: ExecutionCaseStatus
}

export interface ExecutionCaseListQuery
  extends ExecutionCaseFilters,
    PageParams {}

export interface ExecutionPipelineListQuery extends PageParams {
  search?: string
}

export type ExecutionCasePage = PaginatedResult<ExecutionCase>
export type ExecutionPipelinePage = PaginatedResult<ExecutionPipeline>

export interface CreateExecutionPipelinePayload {
  code: string
  name: string
  description?: string
  defaultTeamId?: string
}

export interface UpdateExecutionPipelinePayload {
  expectedRevision: number
  name?: string
  description?: string | null
  defaultTeamId?: string | null
  isActive?: boolean
}

export interface CreateExecutionStagePayload {
  expectedRevision: number
  code: string
  name: string
  description?: string | null
  color?: string | null
  sortOrder?: number
  isInitial?: boolean
  outcome?: ExecutionStageOutcome | null
  maxDurationDays?: number | null
  requireChecklist?: boolean
}

export interface UpdateExecutionStagePayload {
  expectedRevision: number
  name?: string
  description?: string | null
  color?: string | null
  sortOrder?: number
  isInitial?: boolean
  isActive?: boolean
  outcome?: ExecutionStageOutcome | null
  maxDurationDays?: number | null
  requireChecklist?: boolean
}

export interface ExecutionStageMutationResult {
  stage: ExecutionStage
  revision: number
}

export interface SaveExecutionTransitionPayload {
  expectedRevision: number
  fromStageId: string
  toStageId: string
  isActive?: boolean
  requireNote?: boolean
}

export interface ExecutionTransitionMutationResult {
  transition: ExecutionTransition
  revision: number
}

export interface CreateExecutionCasePayload {
  opportunityId: string
  pipelineId: string
  title: string
  description?: string | null
  scopeOfWork?: string | null
  location?: string | null
  customerContact?: string | null
  priority?: ExecutionPriority
  ownerId?: string | null
  teamId?: string | null
  plannedStartAt?: string | null
  dueAt?: string | null
}

export interface UpdateExecutionCasePayload {
  expectedRevision: number
  title?: string
  description?: string | null
  scopeOfWork?: string | null
  location?: string | null
  customerContact?: string | null
  priority?: ExecutionPriority
  plannedStartAt?: string | null
  dueAt?: string | null
}

export interface AssignExecutionCasePayload {
  expectedRevision: number
  ownerId?: string | null
  teamId?: string | null
}

export interface TransitionExecutionCasePayload {
  expectedRevision: number
  toStageId: string
  note?: string
  completionSummary?: string
}

export interface ChangeExecutionCaseStatusPayload {
  expectedRevision: number
  status: "ACTIVE" | "ON_HOLD"
  reason?: string
}

export interface ExecutionCaseHistoryEntry {
  id: string
  caseId?: string
  actorId?: string
  action: string
  note?: string | null
  metadata?: Record<string, unknown> | null
  createdAt: string
}

export interface ExecutionLinkedTask {
  linkId: string
  id: string
  title: string
  status: string
}

export interface ExecutionTaskLinksPage {
  data: ExecutionLinkedTask[]
  meta: {
    page: number
    limit: number
    hasNext: boolean
  }
}

export interface ExecutionTeamOption {
  id: string
  name: string
  isActive?: boolean
}

export interface ExecutionOwnerOption {
  id: string
  fullName: string
}

export interface ExecutionOpportunityOption {
  id: string
  title: string
  company: {
    id: string
    legalName: string
  }
}

export interface ExecutionOption {
  id: string
  label: string
  secondary?: string
}
