import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { unwrapApiResponse } from '@/lib/apiResponse'
import { useQueryScope } from '@/lib/queryScope'

export type MonthlyFilters = { year?: number; month?: number; teamId?: string }
export type MonthlyValues = Record<string, number | null>
type Comparison = { value: number | null; delta: number | null; percent: number | null }
export type MonthlyStats = {
  values: MonthlyValues
  previous: MonthlyValues
  previousFull: MonthlyValues
  average: MonthlyValues
  historyMonths: number
  comparisons: Record<string, { previous: Comparison; average: Comparison }>
}
export type MonthlyMember = MonthlyStats & {
  evidence: Record<string, Array<{ id: string; label: string; href: string }>>
  user: { id: string; fullName: string; avatarObjectKey?: string | null; teamRef?: { name: string } | null }
  customers: Array<{ id: string; brandName: string | null; legalName: string; logoObjectKey: string | null;
    value: number | null; count: number; isNew: boolean; opportunities: Array<{ id: string; title: string }> }>
}
export type MonthlyReport = {
  period: { year: number; month: number; timezone: string; start: string; end: string; cutoff: string;
    partial: boolean; previousStart: string; previousEnd: string }
  financialVisible: boolean
  metrics: Array<{ key: string; label: string; financial: boolean }>
  members: MonthlyMember[]
  summary: MonthlyStats
  leaders: Array<{ key: string; label: string; value: number; userIds: string[] }>
  trend: Array<{ year: number; month: number; values: MonthlyValues }>
}
export function useMonthlyReport(filters: MonthlyFilters) {
  const scope = useQueryScope()
  return useQuery({
    queryKey: ['reports', 'monthly-performance', scope, filters],
    queryFn: async () => {
      const response = await api.get('/reports/monthly-performance', { params: filters })
      return unwrapApiResponse<MonthlyReport>(response.data)
    },
  })
}
