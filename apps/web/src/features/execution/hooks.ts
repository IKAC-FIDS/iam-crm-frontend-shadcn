import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query"

import { useQueryScope } from "@/lib/queryScope"

import * as executionApi from "./api"
import type {
  AssignExecutionCasePayload,
  ChangeExecutionCaseStatusPayload,
  CreateExecutionCasePayload,
  CreateExecutionPipelinePayload,
  CreateExecutionStagePayload,
  ExecutionCaseListQuery,
  ExecutionPipelineListQuery,
  SaveExecutionTransitionPayload,
  TransitionExecutionCasePayload,
  UpdateExecutionCasePayload,
  UpdateExecutionPipelinePayload,
  UpdateExecutionStagePayload,
} from "./types"

export const executionKeys = {
  all: ["execution"] as const,
  pipelines: () => [...executionKeys.all, "pipelines"] as const,
  pipelineList: (query: ExecutionPipelineListQuery, scope: string) =>
    [...executionKeys.pipelines(), "list", scope, query] as const,
  pipelineDetail: (id: string, scope: string) =>
    [...executionKeys.pipelines(), "detail", id, scope] as const,
  cases: () => [...executionKeys.all, "cases"] as const,
  caseList: (query: ExecutionCaseListQuery, scope: string) =>
    [...executionKeys.cases(), "list", scope, query] as const,
  caseDetail: (id: string) => [...executionKeys.cases(), "detail", id] as const,
  history: (id: string, page: number, limit: number) =>
    [...executionKeys.caseDetail(id), "history", page, limit] as const,
  tasks: (id: string, page: number, limit: number) =>
    [...executionKeys.caseDetail(id), "tasks", page, limit] as const,
  options: {
    opportunities: (search: string, scope: string) =>
      [...executionKeys.all, "options", "opportunities", scope, search] as const,
    teams: (search: string, scope: string) =>
      [...executionKeys.all, "options", "teams", scope, search] as const,
    owners: (teamId: string | undefined, search: string, scope: string) =>
      [
        ...executionKeys.all,
        "options",
        "owners",
        scope,
        teamId ?? "",
        search,
      ] as const,
  },
}

export function useExecutionPipelines(
  query: ExecutionPipelineListQuery,
  enabled = true
) {
  const scope = useQueryScope()
  return useQuery({
    queryKey: executionKeys.pipelineList(query, scope),
    queryFn: () => executionApi.getExecutionPipelines(query),
    enabled,
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  })
}

export function useExecutionPipeline(id: string, enabled = true) {
  const scope = useQueryScope()
  return useQuery({
    queryKey: executionKeys.pipelineDetail(id, scope),
    queryFn: () => executionApi.getExecutionPipeline(id),
    enabled: enabled && Boolean(id),
    staleTime: 30_000,
  })
}

export function useExecutionCases(
  query: ExecutionCaseListQuery,
  enabled = true
) {
  const scope = useQueryScope()
  return useQuery({
    queryKey: executionKeys.caseList(query, scope),
    queryFn: () => executionApi.getExecutionCases(query),
    enabled,
    placeholderData: keepPreviousData,
    staleTime: 15_000,
  })
}

export function useExecutionCase(id: string, enabled = true) {
  const scope = useQueryScope()
  return useQuery({
    queryKey: [...executionKeys.caseDetail(id), scope] as const,
    queryFn: () => executionApi.getExecutionCase(id),
    enabled: enabled && Boolean(id),
  })
}

export function useExecutionCaseHistory(
  id: string,
  page: number,
  enabled = true
) {
  const scope = useQueryScope()
  const limit = 10
  return useQuery({
    queryKey: [...executionKeys.history(id, page, limit), scope] as const,
    queryFn: () => executionApi.getExecutionCaseHistory(id, page, limit),
    enabled: enabled && Boolean(id),
    placeholderData: keepPreviousData,
  })
}

export function useExecutionCaseTasks(
  id: string,
  page: number,
  enabled = true
) {
  const scope = useQueryScope()
  const limit = 10
  return useQuery({
    queryKey: [...executionKeys.tasks(id, page, limit), scope] as const,
    queryFn: () => executionApi.getExecutionCaseTasks(id, page, limit),
    enabled: enabled && Boolean(id),
    placeholderData: keepPreviousData,
  })
}

export function useExecutionTeamOptions(enabled = true, search = "") {
  const scope = useQueryScope()
  return useQuery({
    queryKey: executionKeys.options.teams(search, scope),
    queryFn: () => executionApi.getExecutionTeamOptions(search),
    enabled,
    staleTime: 5 * 60_000,
  })
}

export function useExecutionOwnerOptions(
  teamId: string | undefined,
  enabled = true,
  search = ""
) {
  const scope = useQueryScope()
  return useQuery({
    queryKey: executionKeys.options.owners(teamId, search, scope),
    queryFn: () => executionApi.getExecutionOwnerOptions(teamId, search),
    enabled,
    staleTime: 2 * 60_000,
  })
}

export function useExecutionOpportunityOptions(enabled = true, search = "") {
  const scope = useQueryScope()
  return useQuery({
    queryKey: executionKeys.options.opportunities(search, scope),
    queryFn: () => executionApi.getExecutionOpportunityOptions(search),
    enabled,
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  })
}

async function invalidatePipelines(client: ReturnType<typeof useQueryClient>) {
  await Promise.all([
    client.invalidateQueries({ queryKey: executionKeys.pipelines() }),
    client.invalidateQueries({ queryKey: executionKeys.cases() }),
  ])
}

async function invalidateCases(client: ReturnType<typeof useQueryClient>) {
  await client.invalidateQueries({ queryKey: executionKeys.cases() })
}

export function useCreateExecutionPipeline() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (payload: CreateExecutionPipelinePayload) =>
      executionApi.createExecutionPipeline(payload),
    onSuccess: () => invalidatePipelines(client),
  })
}

export function useUpdateExecutionPipeline() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string
      payload: UpdateExecutionPipelinePayload
    }) => executionApi.updateExecutionPipeline(id, payload),
    onSuccess: () => invalidatePipelines(client),
  })
}

export function useCreateExecutionStage(pipelineId: string) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (payload: CreateExecutionStagePayload) =>
      executionApi.createExecutionStage(pipelineId, payload),
    onSuccess: () => invalidatePipelines(client),
  })
}

export function useUpdateExecutionStage(pipelineId: string) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({
      stageId,
      payload,
    }: {
      stageId: string
      payload: UpdateExecutionStagePayload
    }) => executionApi.updateExecutionStage(pipelineId, stageId, payload),
    onSuccess: () => invalidatePipelines(client),
  })
}

export function useSaveExecutionTransition(pipelineId: string) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (payload: SaveExecutionTransitionPayload) =>
      executionApi.saveExecutionTransition(pipelineId, payload),
    onSuccess: () => invalidatePipelines(client),
  })
}

export function useCreateExecutionCase() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (payload: CreateExecutionCasePayload) =>
      executionApi.createExecutionCase(payload),
    onSuccess: () => invalidateCases(client),
  })
}

export function useUpdateExecutionCase(id: string) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (payload: UpdateExecutionCasePayload) =>
      executionApi.updateExecutionCase(id, payload),
    onSuccess: () => invalidateCases(client),
  })
}

export function useAssignExecutionCase(id: string) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (payload: AssignExecutionCasePayload) =>
      executionApi.assignExecutionCase(id, payload),
    onSuccess: () => invalidateCases(client),
  })
}

export function useTransitionExecutionCase(id: string) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (payload: TransitionExecutionCasePayload) =>
      executionApi.transitionExecutionCase(id, payload),
    onSuccess: () => invalidateCases(client),
  })
}

export function useChangeExecutionCaseStatus(id: string) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (payload: ChangeExecutionCaseStatusPayload) =>
      executionApi.changeExecutionCaseStatus(id, payload),
    onSuccess: () => invalidateCases(client),
  })
}

export function useAddExecutionCaseNote(id: string) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (payload: { expectedRevision: number; note: string }) =>
      executionApi.addExecutionCaseNote(id, payload),
    onSuccess: () => invalidateCases(client),
  })
}

export function useAddExecutionChecklistItem(id: string) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (payload: {
      expectedRevision: number
      title: string
      isRequired?: boolean
    }) => executionApi.addExecutionChecklistItem(id, payload),
    onSuccess: () => invalidateCases(client),
  })
}

export function useCompleteExecutionChecklistItem(id: string) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({
      itemId,
      payload,
    }: {
      itemId: string
      payload: { expectedRevision: number; isCompleted: boolean }
    }) =>
      executionApi.completeExecutionChecklistItem(id, itemId, payload),
    onSuccess: () => invalidateCases(client),
  })
}

export function useLinkExecutionCaseTask(id: string) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (payload: { expectedRevision: number; taskId: string }) =>
      executionApi.linkExecutionCaseTask(id, payload),
    onSuccess: () => invalidateCases(client),
  })
}
