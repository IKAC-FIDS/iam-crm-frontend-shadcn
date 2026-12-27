import { api } from "@/lib/api"
import { unwrapApiResponse } from "@/lib/apiResponse"

import type {
  DashboardLatestActivity,
  DashboardSummary,
  DashboardSummaryQuery,
} from "../types/dashboard.types"

function summaryParams(query: DashboardSummaryQuery) {
  return {
    startDate: query.startDate || undefined,
    endDate: query.endDate || undefined,
    ownershipScope: query.ownershipScope || "mine",
  }
}

export async function getDashboardSummary(
  query: DashboardSummaryQuery = {},
  signal?: AbortSignal
) {
  const response = await api.get("/dashboard/summary", {
    params: summaryParams(query),
    signal,
  })
  return unwrapApiResponse<DashboardSummary>(response.data)
}

export async function getDashboardLatestActivities(signal?: AbortSignal) {
  const response = await api.get("/dashboard/latest-activities", { signal })
  return unwrapApiResponse<DashboardLatestActivity[]>(response.data)
}
