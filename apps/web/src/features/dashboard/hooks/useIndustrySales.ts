import { useMemo } from "react"
import { useQuery } from "@tanstack/react-query"

import { usePipelineStages } from "@/features/opportunities/hooks/useOpportunities"
import { useQueryScope } from "@/lib/queryScope"

import { getWonOpportunitiesForIndustrySales } from "../api/industrySalesApi"
import type { DashboardOwnershipScope } from "../types/dashboard.types"
import { buildIndustrySalesShare } from "../utils/dashboardModel"

export function useIndustrySales({
  enabled,
  startDate,
  endDate,
  ownershipScope,
}: {
  enabled: boolean
  startDate?: string
  endDate?: string
  ownershipScope: DashboardOwnershipScope
}) {
  const scope = useQueryScope()
  const stagesQuery = usePipelineStages(enabled)
  const stageCodes = useMemo(
    () =>
      [
        ...new Set(
          (stagesQuery.data ?? [])
            .filter(
              (stage) =>
                stage.terminalType === "WON" && Boolean(stage.code?.trim())
            )
            .map((stage) => stage.code.trim())
        ),
      ].sort(),
    [stagesQuery.data]
  )
  const salesQuery = useQuery({
    queryKey: [
      "dashboard",
      "industry-sales",
      scope,
      { startDate, endDate, ownershipScope, stageCodes },
    ],
    queryFn: async ({ signal }) => {
      const rows = await getWonOpportunitiesForIndustrySales(
        { stageCodes, ownershipScope },
        signal
      )
      return buildIndustrySalesShare(rows, { startDate, endDate })
    },
    enabled:
      enabled &&
      Boolean(startDate) &&
      Boolean(endDate) &&
      stageCodes.length > 0,
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  })

  const noWonStages = stagesQuery.isSuccess && stageCodes.length === 0
  const isLoading =
    enabled &&
    (stagesQuery.isPending ||
      (!stagesQuery.isError &&
        !noWonStages &&
        salesQuery.isPending))
  const isError =
    enabled && (stagesQuery.isError || salesQuery.isError)

  return {
    data: noWonStages ? undefined : salesQuery.data,
    isLoading,
    isFetching: stagesQuery.isFetching || salesQuery.isFetching,
    isError,
    error: stagesQuery.error ?? salesQuery.error,
    refetch: () =>
      stagesQuery.isError
        ? stagesQuery.refetch()
        : salesQuery.refetch(),
  }
}
