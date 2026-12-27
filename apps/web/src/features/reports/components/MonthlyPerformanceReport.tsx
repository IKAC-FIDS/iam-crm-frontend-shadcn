import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowDown,
  ArrowUp,
  Banknote,
  CalendarDays,
  ChevronLeft,
  Crown,
  HandCoins,
  Sparkles,
  Target,
  Trophy,
  UserCheck,
  Users,
} from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@workspace/ui/components/dialog'
import { IdentityAvatar } from '@/components/shared/IdentityAvatar'
import { SurfaceCard } from '@/components/shared/SurfaceCard'
import type { MonthlyMember, MonthlyReport } from '../api/monthlyReports'
import { compactReportMoney, exactReportMoney, formatReportMoney } from '../utils/reportMoney'

const number = new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 1 })
const format = (v: number | null | undefined) => v == null ? '—' : number.format(v)
const percent = (v: number | null | undefined) => v == null ? '—' : `${format(v)}٪`
const cell = 'border-b border-[var(--app-divider)] px-3 py-3 text-start'
const salesKeys = ['wonValue', 'wonCount', 'customerCount', 'newCustomers', 'opportunitiesCreated', 'winRate']
const mainLeaderKeys = ['wonValue', 'wonCount', 'newCustomers']
const salesDetailKeys = ['wonCount', 'wonValue', 'averageSale', 'customerCount', 'newCustomers']

const MONTHS = ['فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند']
const summaryIcons: Record<string, typeof Target> = {
  wonValue: Banknote,
  wonCount: HandCoins,
  customerCount: Users,
  newCustomers: UserCheck,
  activities: Target,
  default: Sparkles,
}
const deltaClass = (change: number | null) => change == null || change === 0
  ? 'text-[var(--app-text-secondary)]'
  : change > 0 ? 'text-[var(--success)]' : 'text-[var(--destructive-foreground)]'
const Delta = ({ change }: { change: number | null }) => {
  const Arrow = change == null || change === 0 ? null : change > 0 ? ArrowUp : ArrowDown
  return <span className={`inline-flex items-center gap-1 ${deltaClass(change)}`}>
    {Arrow ? <Arrow aria-hidden="true" className="size-3.5" /> : null}
    {change == null ? 'بدون مبنای مقایسه' : `${percent(Math.abs(change))}`}
  </span>
}

function Customers({ member, onlyNew = false }: { member: MonthlyMember; onlyNew?: boolean }) {
  const customers = member.customers.filter((c) => !onlyNew || c.isNew)
    .sort((a, b) => (b.value ?? b.count) - (a.value ?? a.count))
  return <ul className="grid gap-3" aria-label={`مشتریان ${member.user.fullName}`}>
    {customers.map((customer) => <li key={customer.id} className="rounded-xl border border-[var(--app-divider)] p-3">
      <div className="flex items-center gap-3">
        <IdentityAvatar name={customer.brandName || customer.legalName} mediaPath={`/companies/${customer.id}/logo`}
          hasMedia={Boolean(customer.logoObjectKey)} mediaVersion={customer.logoObjectKey} className="size-10" imageClassName="object-contain bg-[var(--app-surface)]" />
        <div className="min-w-0 flex-1 text-sm">
          <Link className="font-bold text-[var(--app-primary)]" to={`/companies/${customer.id}`}>{customer.brandName || customer.legalName}</Link>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--app-text-secondary)]">
            <span>{format(customer.count)} فروش</span>
            {customer.value !== null ? <span className="font-semibold text-[var(--app-heading)]" title={exactReportMoney(customer.value)}>{formatReportMoney(customer.value)}</span> : null}
          </div>
        </div>
      </div>
      <details className="mt-3 text-xs"><summary className="cursor-pointer text-[var(--app-text-secondary)]">مشاهده فرصت‌های فروش</summary>
        <div className="mt-2 grid gap-2">{customer.opportunities.map((o) => <Link key={o.id} to={`/opportunities/${o.id}`} className="text-[var(--app-primary)] underline">{o.title}</Link>)}</div>
      </details>
    </li>)}
    {!customers.length ? <li className="text-sm text-[var(--app-text-secondary)]">مشتری‌ای برای این شاخص ثبت نشده است.</li> : null}
  </ul>
}

export function MonthlyPerformanceReport({ data }: { data: MonthlyReport }) {
  const [sort, setSort] = useState({ key: 'wonCount', desc: true })
  const [comparisonMetric, setComparisonMetric] = useState('wonCount')
  const [selection, setSelection] = useState<{ memberId: string; metric: string }>()
  const [preset, setPreset] = useState<'sales' | 'activity' | 'all'>('sales')
  const [visible, setVisible] = useState<string[] | null>(null)
  const [tableMode, setTableMode] = useState<'overview' | 'comparison'>('overview')
  const metrics = new Map(data.metrics.map((m) => [m.key, m]))
  const isFinancial = (key: string) => Boolean(metrics.get(key)?.financial)
  const value = (key: string, v: number | null | undefined) => isFinancial(key)
    ? formatReportMoney(v) : key.endsWith('Rate') ? percent(v) : format(v)
  const exact = (key: string, v: number | null | undefined) => isFinancial(key) ? exactReportMoney(v) : undefined
  const defaultColumns = data.metrics.filter((m) => preset === 'all' || (preset === 'sales'
    ? salesKeys.includes(m.key)
    : m.key.startsWith('activity:') ? (data.summary.values[m.key] ?? 0) > 0
      : ['activities', 'meetings', 'tasksCreated', 'tasksCompleted', 'onTimeRate'].includes(m.key)))
  const columns = visible ? data.metrics.filter((m) => visible.includes(m.key)) : defaultColumns
  const sorted = [...data.members].sort((a, b) => {
    const av = a.values[sort.key], bv = b.values[sort.key]
    if (av == null) return bv == null ? a.user.id.localeCompare(b.user.id) : 1
    if (bv == null) return -1
    return (sort.desc ? bv - av : av - bv) || a.user.fullName.localeCompare(b.user.fullName, 'fa')
  })
  const member = data.members.find((m) => m.user.id === selection?.memberId)
  const detailMetric = selection?.metric ?? comparisonMetric
  const summaryMetrics = ['wonValue', 'wonCount', 'customerCount', 'newCustomers', 'activities']
    .flatMap((key) => metrics.get(key) ? [metrics.get(key)!] : [])
  const activeLeaders = data.leaders.filter((l) => l.value > 0 && l.userIds.length)
  const primaryLeaders = activeLeaders.filter((l) => mainLeaderKeys.includes(l.key))
  const otherLeaders = activeLeaders.filter((l) => !mainLeaderKeys.includes(l.key))
  const openMember = (memberId: string, metric: string) => setSelection({ memberId, metric })

  function download() {
    const escape = (v: string) => `"${v.replace(/"/g, '""')}"`
    const safe = (v: string) => /^[=+\-@\t\r]/.test(v) ? `'${v}` : v
    const rows = [['کارشناس', ...columns.map((m) => safe(`${m.label}${m.financial ? ' (تومان)' : ''}`))],
      ...sorted.map((m) => [safe(m.user.fullName), ...columns.map((c) => {
        const v = m.values[c.key]
        return v == null ? '' : String(c.financial ? v / 10 : v)
      })])]
    const url = URL.createObjectURL(new Blob(['\uFEFF' + rows.map((r) => r.map(escape).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' }))
    const a = document.createElement('a'); a.href = url; a.download = `performance-${data.period.year}-${data.period.month}.csv`; a.click(); URL.revokeObjectURL(url)
  }

  function leaderTitle(leader: MonthlyReport['leaders'][number]) {
    const sellerLabels: Record<string, string> = {
      wonValue: 'مبلغ فروش',
      wonCount: 'تعداد فروش',
      customerCount: 'خریدار یکتا',
      newCustomers: 'جذب مشتری جدید',
      winRate: 'نرخ موفقیت',
      averageSale: 'میانگین مبلغ فروش',
      opportunitiesCreated: 'فرصت ایجادشده',
      activeCreatedValue: 'ارزش فعال‌های ایجادشده',
    }
    if (sellerLabels[leader.key]) return `برترین فروشنده - ${sellerLabels[leader.key]}`
    const userLabels: Record<string, string> = {
      activities: 'ثبت فعالیت',
      tasksCreated: 'ثبت کار',
      tasksCompleted: 'انجام کار',
      meetings: 'برگزاری جلسه',
      onTimeRate: 'انجام به‌موقع کارها',
    }
    return `برترین کاربر - ${userLabels[leader.key] ?? leader.label}`
  }

  function leaderCard(leader: MonthlyReport['leaders'][number]) {
    const single = leader.userIds.length === 1
    return <SurfaceCard key={leader.key} className="relative flex flex-col gap-4 overflow-hidden p-4">
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-l from-[var(--app-primary)] to-[var(--app-primary)]/40" />
      <div className="flex items-start gap-2.5">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[var(--app-primary-soft)] text-[var(--app-primary)]">
          <Trophy aria-hidden="true" className="size-4" />
        </span>
        <div className="min-w-0">
          <h3 className="text-sm font-bold leading-6 text-[var(--app-heading)]">{leaderTitle(leader)}</h3>
          <p className="text-[11px] text-[var(--app-text-secondary)]">نفر برتر {MONTHS[data.period.month - 1]}</p>
        </div>
      </div>
      <div className="grid gap-3">{leader.userIds.map((id) => {
        const winner = data.members.find((m) => m.user.id === id)
        if (!winner) return null
        return <button key={id} type="button" className="flex items-center gap-3 rounded-xl border border-[var(--app-divider)] bg-[var(--app-background)] p-3 text-start transition hover:border-[var(--app-primary)]/40 hover:bg-[var(--app-primary-soft)]/40" onClick={() => openMember(id, leader.key)} aria-label={`جزئیات ${leader.label} ${winner.user.fullName}`}>
          <span className="relative shrink-0">
            <IdentityAvatar name={winner.user.fullName} mediaPath={`/users/${id}/avatar`} hasMedia={Boolean(winner.user.avatarObjectKey)} mediaVersion={winner.user.avatarObjectKey} className="size-12" />
            {single ? <Crown aria-hidden="true" className="absolute -top-2 -end-1 size-5 -rotate-12 text-[var(--warning-foreground)]" /> : null}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-bold text-[var(--app-heading)]">{winner.user.fullName}</span>
            {leader.userIds.length > 1 ? <span className="text-[11px] text-[var(--app-text-secondary)]">رتبه مشترک</span> : <span className="text-[11px] text-[var(--app-text-secondary)]">نفر برتر</span>}
          </span>
          <span className="flex shrink-0 flex-col items-end gap-0.5">
            <strong className="text-base font-black leading-6 text-[var(--app-primary)]" title={exact(leader.key, leader.value)}>{value(leader.key, leader.value)}</strong>
            <ChevronLeft aria-hidden="true" className="size-4 text-[var(--app-text-secondary)]" />
          </span>
        </button>
      })}</div>
    </SurfaceCard>
  }

  const heroMonth = data.period.year.toLocaleString('fa-IR', { useGrouping: false })
  return <div className="grid gap-5">
    <div className="relative overflow-hidden rounded-2xl bg-gradient-to-l from-[var(--app-primary)] via-[var(--app-primary)] to-[var(--app-primary)]/60 p-5 text-[var(--on-primary)] sm:p-6">
      <div aria-hidden="true" className="pointer-events-none absolute -start-10 -top-10 size-44 rounded-full bg-[color-mix(in_srgb,var(--nav-text)_10%,transparent)] blur-2xl" />
      <div aria-hidden="true" className="pointer-events-none absolute -bottom-14 end-6 size-40 rounded-full bg-[color-mix(in_srgb,var(--nav-text)_10%,transparent)] blur-2xl" />
      <div className="relative flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="grid size-11 place-items-center rounded-xl bg-[color-mix(in_srgb,var(--nav-text)_15%,transparent)] ring-1 ring-[color-mix(in_srgb,var(--nav-text)_25%,transparent)]"><CalendarDays aria-hidden="true" className="size-5" /></span>
          <div>
            <p className="text-sm font-bold">{MONTHS[data.period.month - 1]} {heroMonth}</p>
            <p className="mt-0.5 text-xs text-[color-mix(in_srgb,var(--nav-text)_80%,transparent)]">
              {data.period.partial ? 'ماه جاری · تا امروز' : 'ماه کامل'} · {data.period.timezone}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 rounded-full bg-[color-mix(in_srgb,var(--nav-text)_15%,transparent)] px-3 py-1.5 text-xs ring-1 ring-[color-mix(in_srgb,var(--nav-text)_25%,transparent)]">
          <Sparkles aria-hidden="true" className="size-4" />
          {format(data.members.length)} عضو فعال
        </div>
      </div>
    </div>

    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">{summaryMetrics.map((m) => {
      const change = data.summary.comparisons[m.key]?.previous.percent
      const Icon = summaryIcons[m.key] ?? summaryIcons.default
      return <SurfaceCard key={m.key} className="group relative space-y-3 overflow-hidden p-4">
        <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 start-0 w-1 bg-gradient-to-b from-[var(--app-primary)] to-[var(--app-primary)]/30" />
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xs text-[var(--app-text-secondary)]">{m.label}</h2>
          <span className="grid size-8 place-items-center rounded-lg bg-[var(--app-primary-soft)] text-[var(--app-primary)]"><Icon aria-hidden="true" className="size-4" /></span>
        </div>
        <strong className="block text-lg leading-8" title={exact(m.key, data.summary.values[m.key])}>{value(m.key, data.summary.values[m.key])}</strong>
        <p className="text-[11px]" title={`ماه قبل: ${value(m.key, data.summary.previous[m.key])} · میانگین گذشته: ${value(m.key, data.summary.average[m.key])}`}>
          <Delta change={change} /> <span className="text-[var(--app-text-secondary)]">نسبت به ماه قبل</span>
        </p>
      </SurfaceCard>
    })}</div>

    <section aria-label="برترین‌های ماه" className="grid gap-3 md:grid-cols-3">{primaryLeaders.map(leaderCard)}</section>
    {otherLeaders.length ? <details className="rounded-xl border border-[var(--app-divider)] p-3 text-xs">
      <summary className="cursor-pointer font-semibold">سایر برترین‌های ماه ({format(otherLeaders.length)})</summary>
      <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{otherLeaders.map(leaderCard)}</div>
    </details> : null}

    <SurfaceCard className="min-w-0 overflow-hidden p-4">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><h2 className="font-bold">مقایسه کارشناسان</h2>
        <button type="button" onClick={download} className="text-xs text-[var(--app-primary)]">خروجی CSV برای اکسل</button>
      </div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1 rounded-lg bg-[var(--app-background)] p-1">{(['overview', 'comparison'] as const).map((mode) => <button key={mode} type="button" aria-pressed={tableMode === mode} onClick={() => setTableMode(mode)} className={`rounded-md px-3 py-2 text-xs ${tableMode === mode ? 'bg-[var(--app-surface)] font-bold text-[var(--app-primary)]' : 'text-[var(--app-text-secondary)]'}`}>
          {mode === 'overview' ? 'عملکرد ماه' : 'مقایسه با گذشته'}
        </button>)}</div>
        {tableMode === 'overview' ? <div className="flex flex-wrap gap-2 text-xs">{(['sales', 'activity', 'all'] as const).map((p) => <button key={p} type="button" aria-pressed={preset === p && visible === null} onClick={() => { setPreset(p); setVisible(null) }} className={`rounded-full border px-3 py-1.5 ${preset === p && visible === null ? 'border-[var(--app-primary)] text-[var(--app-primary)]' : 'border-[var(--app-divider)]'}`}>
          {{ sales: 'فروش', activity: 'فعالیت‌ها', all: 'همه شاخص‌ها' }[p]}
        </button>)}</div> : <label className="text-xs">شاخص <select aria-label="شاخص مقایسه" value={comparisonMetric} onChange={(e) => setComparisonMetric(e.target.value)} className="rounded border bg-[var(--app-surface)] p-2">
          {data.metrics.map((m) => <option key={m.key} value={m.key}>{m.label}</option>)}
        </select></label>}
      </div>

      {tableMode === 'overview' ? <>
        <details className="mb-3 text-xs"><summary className="cursor-pointer text-[var(--app-text-secondary)]">تنظیم ستون‌ها</summary><div className="flex flex-wrap gap-3 p-3">
          {data.metrics.map((m) => <label key={m.key} className="flex gap-1"><input type="checkbox" checked={columns.some((c) => c.key === m.key)} onChange={(e) => {
            const current = columns.map((c) => c.key)
            setVisible(e.target.checked ? [...current, m.key] : current.filter((k) => k !== m.key))
          }} />{m.label}</label>)}
        </div></details>
        <div className="overflow-x-auto"><table className="w-full text-sm"><caption className="sr-only">عملکرد ماهانه کارشناسان؛ برای مرتب‌سازی عنوان ستون را انتخاب کنید. مبالغ به تومان.</caption><thead><tr>
          <th className={`${cell} sticky start-0 z-10 bg-[var(--app-surface)] whitespace-nowrap`}>کارشناس</th>
          {columns.map((m) => <th key={m.key} className={`${cell} min-w-24`} aria-sort={sort.key === m.key ? sort.desc ? 'descending' : 'ascending' : 'none'}>
            <button type="button" onClick={() => setSort({ key: m.key, desc: sort.key === m.key ? !sort.desc : true })}>{m.label} {sort.key === m.key ? sort.desc ? '↓' : '↑' : ''}</button>
          </th>)}
        </tr></thead><tbody>{sorted.map((m) => <tr key={m.user.id} className="transition-colors odd:bg-[var(--app-background)]/40 hover:bg-[var(--app-primary-soft)]/40">
          <th className={`${cell} sticky start-0 bg-[var(--app-surface)] whitespace-nowrap`}><button type="button" className="text-[var(--app-primary)]" onClick={() => openMember(m.user.id, 'wonCount')}>{m.user.fullName}</button></th>
          {columns.map((c) => { const max = Math.max(0, ...data.members.map((row) => row.values[c.key] ?? 0)); return <td key={c.key} className={`${cell} ${max > 0 && m.values[c.key] === max ? 'font-bold text-[var(--app-primary)]' : ''}`} title={exact(c.key, m.values[c.key])}>
            <button type="button" className="min-w-12 text-start text-xs leading-6" onClick={() => openMember(m.user.id, c.key)}>{value(c.key, m.values[c.key])}</button>
          </td> })}
        </tr>)}</tbody><tfoot><tr><th className={`${cell} sticky start-0 bg-[var(--app-surface)] whitespace-nowrap`}>کل تیم</th>{columns.map((c) => <td key={c.key} className={`${cell} text-xs leading-6`} title={exact(c.key, data.summary.values[c.key])}>{value(c.key, data.summary.values[c.key])}</td>)}</tr></tfoot></table></div>
      </> : <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr>{['کارشناس', 'این ماه', data.period.partial ? 'ماه قبل تا همین مدت' : 'ماه قبل', 'تغییر', 'میانگین گذشته', 'تغییر با میانگین'].map((h) => <th key={h} className={`${cell} whitespace-nowrap`}>{h}</th>)}</tr></thead>
        <tbody>{sorted.map((m) => <tr key={m.user.id} className="transition-colors odd:bg-[var(--app-background)]/40 hover:bg-[var(--app-primary-soft)]/40">
          <th className={`${cell} whitespace-nowrap`}><button type="button" onClick={() => openMember(m.user.id, comparisonMetric)} className="text-[var(--app-primary)]">{m.user.fullName}</button></th>
          <td className={cell} title={exact(comparisonMetric, m.values[comparisonMetric])}>{value(comparisonMetric, m.values[comparisonMetric])}</td>
          <td className={cell} title={exact(comparisonMetric, m.previous[comparisonMetric])}>{value(comparisonMetric, m.previous[comparisonMetric])}</td>
          <td className={cell}>{percent(m.comparisons[comparisonMetric]?.previous.percent)}</td>
          <td className={cell} title={`مبنای میانگین: ${format(m.historyMonths)} ماه؛ ${exact(comparisonMetric, m.average[comparisonMetric]) ?? ''}`}>{value(comparisonMetric, m.average[comparisonMetric])}</td>
          <td className={cell}>{percent(m.comparisons[comparisonMetric]?.average.percent)}</td>
        </tr>)}</tbody></table></div>}
      {!data.members.length ? <p className="p-4 text-sm">عضوی در تیم انتخاب‌شده وجود ندارد.</p> : null}
      <p className="mt-3 text-[11px] text-[var(--app-text-secondary)]">برای دیدن جزئیات روی نام یا عدد کلیک کنید. مبالغ به تومان هستند؛ مقدار دقیق با مکث روی مبلغ نمایش داده می‌شود.</p>
    </SurfaceCard>

    <SurfaceCard className="min-w-0 overflow-hidden p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-bold">روند فروش</h2>
          <p className="mt-0.5 text-xs text-[var(--app-text-secondary)]">{metrics.get(comparisonMetric)?.label} در {format(data.trend.length)} ماه گذشته</p>
        </div>
        <span className="rounded-full bg-[var(--app-primary-soft)] px-2.5 py-1 text-[11px] font-semibold text-[var(--app-primary)]">آخرین دوره: {MONTHS[data.period.month - 1]}</span>
      </div>
      {data.trend.length ? (() => {
        const width = 760, height = 240, padX = 30, padTop = 34, padBottom = 38
        const innerW = width - padX * 2, innerH = height - padTop - padBottom
        const values = data.trend.map((p) => Math.max(0, p.values[comparisonMetric] ?? 0))
        const max = Math.max(1, ...values)
        const step = data.trend.length > 1 ? innerW / (data.trend.length - 1) : 0
        const points = values.map((v, i) => ({ x: padX + step * i, y: padTop + innerH - (v / max) * innerH, v, period: data.trend[i] }))
        const line = points.map((point, i) => `${i === 0 ? 'M' : 'L'}${point.x},${point.y}`).join(' ')
        const area = `${line} L${points[points.length - 1].x},${padTop + innerH} L${points[0].x},${padTop + innerH} Z`
        return <svg viewBox={`0 0 ${width} ${height}`} className="mt-4 h-auto w-full" role="img" aria-label={`نمودار روند ${metrics.get(comparisonMetric)?.label}`}>
          <defs>
            <linearGradient id="report-trend-area" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--app-primary)" stopOpacity="0.38" />
              <stop offset="100%" stopColor="var(--app-primary)" stopOpacity="0" />
            </linearGradient>
          </defs>
          {[0, 0.25, 0.5, 0.75, 1].map((ratio) => (
            <line key={ratio} x1={padX} x2={width - padX} y1={padTop + innerH * ratio} y2={padTop + innerH * ratio} stroke="var(--app-divider)" strokeDasharray="4 6" />
          ))}
          <path d={area} fill="url(#report-trend-area)" />
          <path d={line} fill="none" stroke="var(--app-primary)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          {points.map((point) => (
            <g key={`${point.period.year}-${point.period.month}`}>
              <title>{`${MONTHS[point.period.month - 1]} ${point.period.year}: ${value(comparisonMetric, point.v)}`}</title>
              <circle cx={point.x} cy={point.y} r="5.5" fill="var(--app-surface)" stroke="var(--app-primary)" strokeWidth="3" />
              <text x={point.x} y={point.y - 13} textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--app-heading)">{isFinancial(comparisonMetric) ? compactReportMoney(point.v) : value(comparisonMetric, point.v)}</text>
              <text x={point.x} y={height - 12} textAnchor="middle" fontSize="10" fill="var(--app-text-secondary)">{MONTHS[point.period.month - 1]}</text>
            </g>
          ))}
        </svg>
      })() : <p className="mt-4 text-sm text-[var(--app-text-secondary)]">داده‌ای برای نمایش روند وجود ندارد.</p>}
    </SurfaceCard>

    <Dialog open={Boolean(member)} onOpenChange={(open) => { if (!open) setSelection(undefined) }}>
      <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-2xl" dir="rtl">
        <DialogHeader><DialogTitle>جزئیات {member?.user.fullName}</DialogTitle><DialogDescription>{metrics.get(detailMetric)?.label} · ماه انتخاب‌شده</DialogDescription></DialogHeader>
        {member ? <div className="grid gap-4">
          <strong className="text-lg leading-8" title={exact(detailMetric, member.values[detailMetric])}>{value(detailMetric, member.values[detailMetric])}</strong>
          <div className="grid gap-2 rounded-xl bg-[var(--app-background)] p-3 text-xs leading-6">
            <div>ماه قبل: <span title={exact(detailMetric, member.previous[detailMetric])}>{value(detailMetric, member.previous[detailMetric])}</span> · تغییر {percent(member.comparisons[detailMetric]?.previous.percent)}</div>
            {data.period.partial ? <div>کل ماه قبل: {value(detailMetric, member.previousFull[detailMetric])}</div> : null}
            <div>میانگین {format(member.historyMonths)} ماه: {value(detailMetric, member.average[detailMetric])} · تغییر {percent(member.comparisons[detailMetric]?.average.percent)}</div>
          </div>
          {salesDetailKeys.includes(detailMetric)
            ? <Customers member={member} onlyNew={detailMetric === 'newCustomers'} />
            : <ul className="grid gap-2">{(member.evidence[detailMetric === 'activeCreatedValue' ? 'activeCreatedCount' : detailMetric] ?? []).map((row) => <li key={row.id}><Link to={row.href} className="text-sm text-[var(--app-primary)] underline">{row.label} · {row.id.slice(0, 8)}</Link></li>)}</ul>}
        </div> : null}
      </DialogContent>
    </Dialog>
  </div>
}
