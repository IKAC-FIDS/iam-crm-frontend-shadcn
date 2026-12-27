import { useQuery } from "@tanstack/react-query"

import { useQueryScope } from "@/lib/queryScope"

import {
  getDashboardLatestActivities,
  getDashboardSummary,
} from "../api/dashboardApi"
import type { DashboardSummaryQuery } from "../types/dashboard.types"

export function useDashboardSummary(
  enabled: boolean,
  query: DashboardSummaryQuery = {}
) {
  const scope = useQueryScope()
  return useQuery({
    queryKey: ["dashboard", "summary", scope, query],
    queryFn: ({ signal }) => getDashboardSummary(query, signal),
    enabled,
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  })
}

export function useDashboardLatestActivities(enabled: boolean) {
  const scope = useQueryScope()
  return useQuery({
    queryKey: ["dashboard", "latest-activities", scope],
    queryFn: ({ signal }) => getDashboardLatestActivities(signal),
    enabled,
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  })
}
