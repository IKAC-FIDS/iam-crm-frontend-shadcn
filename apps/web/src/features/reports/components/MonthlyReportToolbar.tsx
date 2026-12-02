import { useState } from 'react'
import { DashboardToolbar } from '@/components/shared/DashboardToolbar'
import { SearchableOptionSelect } from '@/components/shared/SearchableOptionSelect'
import { UsersRound } from 'lucide-react'
import type { MonthlyFilters, MonthlyReport } from '../api/monthlyReports'
import { useReportFilterOptions } from '../hooks/useReportsAnalytics'
import { addJalaliMonths, dateToJalali } from '@/lib/date/jalali'

const months = ['فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند']
export function MonthlyReportToolbar({ filters, period, onChange }: {
  filters: MonthlyFilters; period?: MonthlyReport['period']; onChange: (filters: MonthlyFilters) => void
}) {
  const options = useReportFilterOptions()
  const [search, setSearch] = useState('')
  const year = filters.year ?? period?.year
  const month = filters.month ?? period?.month
  const currentYear = dateToJalali(new Date()).year
  const changeMonth = (offset: number) => {
    if (year && month) onChange({ ...filters, ...addJalaliMonths(year, month, offset) })
  }
  return <DashboardToolbar title="گزارش ماهانه تیم" description="دوره شمسی و منطقه زمانی سازمان؛ بدون بازه دلخواه" icon={UsersRound}>
    <div className="flex w-full flex-wrap items-end gap-3">
      <label className="grid gap-1 text-xs">سال<select aria-label="سال گزارش" value={year ?? ''} className="w-24 rounded border bg-[var(--app-surface)] p-2" onChange={(e) => onChange({ ...filters, year: Number(e.target.value), month })}>
        {!year ? <option value="">…</option> : null}
        {Array.from({ length: Math.max(1, currentYear - 1300 + 1) }, (_, index) => currentYear - index).map((value) => <option key={value} value={value}>{value.toLocaleString('fa-IR', { useGrouping: false })}</option>)}
      </select></label>
      <label className="grid gap-1 text-xs">ماه<select aria-label="ماه گزارش" value={month ?? ''} className="rounded border bg-[var(--app-surface)] p-2" onChange={(e) => onChange({ ...filters, year, month: Number(e.target.value) })}>
        {!month ? <option value="">در حال دریافت…</option> : null}
        {months.map((label, index) => <option key={label} value={index + 1}>{label}</option>)}
      </select></label>
      <div className="min-w-60"><SearchableOptionSelect value={filters.teamId} options={(options.data?.teams ?? [])
        .filter((t) => t.label.includes(search) || t.code.toLowerCase().includes(search.toLowerCase()))
        .map((t) => ({ id: t.id, label: t.label, secondary: t.code }))}
        search={search} onSearchChange={setSearch} onChange={(teamId) => onChange({ ...filters, teamId })}
        ariaLabel="تیم گزارش" placeholder="همه تیم‌ها" loading={options.isLoading} /></div>
      <button type="button" disabled={!year || !month} onClick={() => changeMonth(-1)} className="rounded border p-2 text-xs">ماه قبل</button>
      <button type="button" disabled={!year || !month} onClick={() => changeMonth(1)} className="rounded border p-2 text-xs">ماه بعد</button>
      <button type="button" onClick={() => onChange({ teamId: filters.teamId })} className="p-2 text-xs">ماه جاری</button>
      {period ? <span className="p-2 text-xs">{period.partial ? 'ماه جاری · تا امروز' : 'ماه کامل'} · {period.timezone}</span> : null}
    </div>
  </DashboardToolbar>
}
