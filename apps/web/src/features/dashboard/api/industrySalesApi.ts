import { z } from "zod"

import { api } from "@/lib/api"
import { parsePaginatedResponse } from "@/lib/pagination"

import type { DashboardOwnershipScope } from "../types/dashboard.types"

const opportunitySalesRowSchema = z.object({
  id: z.string(),
  estimatedValue: z
    .union([z.string(), z.number()])
    .nullable()
    .optional(),
  wonAt: z.string().nullable().optional(),
  company: z
    .object({
      industry: z.string().nullable().optional(),
    })
    .nullable()
    .optional(),
})

export type OpportunitySalesRow = z.infer<typeof opportunitySalesRowSchema>

/**
 * Reads won opportunities through the existing paginated opportunities API.
 * The dashboard summary has no industry breakdown, so the chart groups these
 * rows client-side for the selected period and ownership scope.
 */
export async function getWonOpportunitiesForIndustrySales(
  params: {
    stageCodes: readonly string[]
    ownershipScope: DashboardOwnershipScope
  },
  signal?: AbortSignal
) {
  const rows: OpportunitySalesRow[] = []
  for (const stage of params.stageCodes) {
    let page = 1
    let totalPages: number
    do {
      const response = await api.get("/opportunities", {
        params: {
          page,
          limit: 100,
          stage,
          ownershipScope: params.ownershipScope,
        },
        signal,
      })
      const parsed = parsePaginatedResponse(response.data, opportunitySalesRowSchema)
      rows.push(...parsed.data)
      totalPages = parsed.meta.totalPages
      page += 1
    } while (page <= totalPages)
  }
  return rows
}
