import { z } from "zod"

import { api } from "@/lib/api"
import { unwrapApiResponse } from "@/lib/apiResponse"
import {
  ApiContractError,
  parsePaginatedResponse,
} from "@/lib/pagination"

import type {
  AssignExecutionCasePayload,
  ChangeExecutionCaseStatusPayload,
  CreateExecutionCasePayload,
  CreateExecutionPipelinePayload,
  CreateExecutionStagePayload,
  ExecutionCase,
  ExecutionCaseHistoryEntry,
  ExecutionCaseListQuery,
  ExecutionCaseMutationResult,
  ExecutionCasePage,
  ExecutionLinkedTask,
  ExecutionOpportunityOption,
  ExecutionOwnerOption,
  ExecutionPipeline,
  ExecutionPipelineListQuery,
  ExecutionPipelinePage,
  ExecutionStage,
  ExecutionStageMutationResult,
  ExecutionTaskLinksPage,
  ExecutionTeamOption,
  ExecutionTransition,
  ExecutionTransitionMutationResult,
  SaveExecutionTransitionPayload,
  TransitionExecutionCasePayload,
  UpdateExecutionCasePayload,
  UpdateExecutionPipelinePayload,
  UpdateExecutionStagePayload,
} from "./types"

function cleanParams(value: Record<string, unknown>) {
  return Object.fromEntries(
    Object.entries(value).filter(
      ([, item]) => item !== undefined && item !== null && item !== ""
    )
  )
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

const pipelineSchema = z
  .custom<ExecutionPipeline>(
    (value) =>
      isRecord(value) &&
      typeof value.id === "string" &&
      typeof value.code === "string" &&
      typeof value.name === "string" &&
      Array.isArray(value.stages) &&
      Array.isArray(value.transitions)
  )
  .transform((value) => ({
    ...value,
    revision: Number(value.revision ?? 1),
    stages: Array.isArray(value.stages) ? value.stages : [],
    transitions: Array.isArray(value.transitions) ? value.transitions : [],
  }))

const executionCaseSchema = z
  .custom<ExecutionCase>(
    (value) =>
      isRecord(value) &&
      typeof value.id === "string" &&
      typeof value.title === "string" &&
      typeof value.revision === "number" &&
      isRecord(value.stage) &&
      isRecord(value.pipeline)
  )
  .transform((value) => ({
    ...value,
    checklist: Array.isArray(value.checklist) ? value.checklist : [],
  }))

const historySchema = z.custom<ExecutionCaseHistoryEntry>(
  (value) => isRecord(value) && typeof value.id === "string" && typeof value.action === "string"
)

const linkedTaskSchema = z.custom<ExecutionLinkedTask>(
  (value) =>
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.linkId === "string" &&
    typeof value.title === "string"
)

const teamOptionSchema = z.custom<ExecutionTeamOption>(
  (value) =>
    isRecord(value) && typeof value.id === "string" && typeof value.name === "string"
)

const ownerOptionSchema = z.custom<ExecutionOwnerOption>(
  (value) =>
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.fullName === "string"
)

const opportunityOptionSchema = z.custom<ExecutionOpportunityOption>(
  (value) =>
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.title === "string" &&
    isRecord(value.company)
)

const stageSchema = z.custom<ExecutionStage>(
  (value) =>
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.name === "string"
)

const transitionSchema = z.custom<ExecutionTransition>(
  (value) =>
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.fromStageId === "string" &&
    typeof value.toStageId === "string"
)

const pipelineResources = "/execution/pipelines"
const caseResources = "/execution/cases"

export async function getExecutionPipelines(
  query: ExecutionPipelineListQuery = { page: 1, limit: 100 }
) {
  const response = await api.get(pipelineResources, {
    params: cleanParams({
      page: query.page,
      limit: query.limit,
      search: query.search?.trim(),
    }),
  })
  return parsePaginatedResponse<ExecutionPipeline>(
    response.data,
    pipelineSchema
  ) satisfies ExecutionPipelinePage
}

export async function getExecutionPipeline(id: string) {
  const response = await api.get(`${pipelineResources}/${id}`)
  return pipelineSchema.parse(unwrapApiResponse<unknown>(response.data))
}

export async function createExecutionPipeline(
  payload: CreateExecutionPipelinePayload
) {
  const response = await api.post(pipelineResources, {
    ...payload,
    code: payload.code.trim().toUpperCase(),
    name: payload.name.trim(),
    description: payload.description?.trim() || undefined,
  })
  return pipelineSchema.parse(unwrapApiResponse<unknown>(response.data))
}

export async function updateExecutionPipeline(
  id: string,
  payload: UpdateExecutionPipelinePayload
) {
  const response = await api.patch(`${pipelineResources}/${id}`, payload)
  return pipelineSchema.parse(unwrapApiResponse<unknown>(response.data))
}

export async function createExecutionStage(
  pipelineId: string,
  payload: CreateExecutionStagePayload
) {
  const response = await api.post(
    `${pipelineResources}/${pipelineId}/stages`,
    { ...payload, code: payload.code.trim().toUpperCase(), name: payload.name.trim() }
  )
  const data = unwrapApiResponse<unknown>(response.data)
  return z
    .object({
      stage: stageSchema,
      revision: z.number().int().positive(),
    })
    .parse(data) satisfies ExecutionStageMutationResult
}

export async function updateExecutionStage(
  pipelineId: string,
  stageId: string,
  payload: UpdateExecutionStagePayload
) {
  const response = await api.patch(
    `${pipelineResources}/${pipelineId}/stages/${stageId}`,
    payload
  )
  const data = unwrapApiResponse<unknown>(response.data)
  return z
    .object({
      stage: stageSchema,
      revision: z.number().int().positive(),
    })
    .parse(data) satisfies ExecutionStageMutationResult
}

export async function saveExecutionTransition(
  pipelineId: string,
  payload: SaveExecutionTransitionPayload
) {
  const response = await api.put(
    `${pipelineResources}/${pipelineId}/transitions`,
    payload
  )
  const data = unwrapApiResponse<unknown>(response.data)
  return z
    .object({
      transition: transitionSchema,
      revision: z.number().int().positive(),
    })
    .parse(data) satisfies ExecutionTransitionMutationResult
}

export async function getExecutionCases(query: ExecutionCaseListQuery) {
  const response = await api.get(caseResources, {
    params: cleanParams({ ...query, search: query.search?.trim() }),
  })
  return parsePaginatedResponse<ExecutionCase>(
    response.data,
    executionCaseSchema
  ) satisfies ExecutionCasePage
}

export async function getExecutionCase(id: string) {
  const response = await api.get(`${caseResources}/${id}`)
  return executionCaseSchema.parse(unwrapApiResponse<unknown>(response.data))
}

export async function createExecutionCase(payload: CreateExecutionCasePayload) {
  const response = await api.post(caseResources, payload)
  return unwrapApiResponse<ExecutionCase>(response.data)
}

export async function updateExecutionCase(
  id: string,
  payload: UpdateExecutionCasePayload
) {
  const response = await api.patch(`${caseResources}/${id}`, payload)
  return unwrapApiResponse<ExecutionCaseMutationResult>(response.data)
}

export async function assignExecutionCase(
  id: string,
  payload: AssignExecutionCasePayload
) {
  const response = await api.post(`${caseResources}/${id}/assign`, payload)
  return unwrapApiResponse<ExecutionCaseMutationResult>(response.data)
}

export async function transitionExecutionCase(
  id: string,
  payload: TransitionExecutionCasePayload
) {
  const response = await api.post(`${caseResources}/${id}/transition`, payload)
  return unwrapApiResponse<ExecutionCaseMutationResult>(response.data)
}

export async function changeExecutionCaseStatus(
  id: string,
  payload: ChangeExecutionCaseStatusPayload
) {
  const response = await api.post(`${caseResources}/${id}/status`, payload)
  return unwrapApiResponse<ExecutionCaseMutationResult>(response.data)
}

export async function getExecutionCaseHistory(
  id: string,
  page = 1,
  limit = 20
) {
  const response = await api.get(`${caseResources}/${id}/history`, {
    params: { page, limit },
  })
  return parsePaginatedResponse<ExecutionCaseHistoryEntry>(
    response.data,
    historySchema
  )
}

export async function addExecutionCaseNote(
  id: string,
  payload: { expectedRevision: number; note: string }
) {
  const response = await api.post(`${caseResources}/${id}/notes`, payload)
  return unwrapApiResponse<ExecutionCaseMutationResult>(response.data)
}

export async function addExecutionChecklistItem(
  id: string,
  payload: {
    expectedRevision: number
    title: string
    isRequired?: boolean
    sortOrder?: number
  }
) {
  const response = await api.post(`${caseResources}/${id}/checklist`, payload)
  return unwrapApiResponse<ExecutionCaseMutationResult>(response.data)
}

export async function completeExecutionChecklistItem(
  id: string,
  itemId: string,
  payload: { expectedRevision: number; isCompleted: boolean }
) {
  const response = await api.patch(
    `${caseResources}/${id}/checklist/${itemId}`,
    payload
  )
  return unwrapApiResponse<ExecutionCaseMutationResult>(response.data)
}

export async function getExecutionCaseTasks(
  id: string,
  page = 1,
  limit = 20
) {
  const response = await api.get(`${caseResources}/${id}/tasks`, {
    params: { page, limit },
  })
  const parsed = z
    .object({
      data: z.array(linkedTaskSchema),
      meta: z.object({
        page: z.number().int().positive(),
        limit: z.number().int().positive(),
        hasNext: z.boolean(),
      }),
    })
    .safeParse(response.data)
  if (!parsed.success) throw new ApiContractError()
  return parsed.data satisfies ExecutionTaskLinksPage
}

export async function linkExecutionCaseTask(
  id: string,
  payload: { expectedRevision: number; taskId: string }
) {
  const response = await api.post(`${caseResources}/${id}/tasks`, payload)
  return unwrapApiResponse<ExecutionCaseMutationResult>(response.data)
}

export async function getExecutionOpportunityOptions(search: string) {
  const response = await api.get(`${caseResources}/opportunity-options`, {
    params: cleanParams({ page: 1, limit: 20, search: search.trim() }),
  })
  return parsePaginatedResponse<ExecutionOpportunityOption>(
    response.data,
    opportunityOptionSchema
  )
}

export async function getExecutionTeamOptions(search: string) {
  const response = await api.get(`${caseResources}/team-options`, {
    params: cleanParams({ page: 1, limit: 100, search: search.trim() }),
  })
  return parsePaginatedResponse<ExecutionTeamOption>(
    response.data,
    teamOptionSchema
  )
}

export async function getExecutionOwnerOptions(teamId: string | undefined, search: string) {
  const response = await api.get(`${caseResources}/owner-options`, {
    params: cleanParams({
      page: 1,
      limit: 100,
      teamId,
      search: search.trim(),
    }),
  })
  return parsePaginatedResponse<ExecutionOwnerOption>(
    response.data,
    ownerOptionSchema
  )
}
