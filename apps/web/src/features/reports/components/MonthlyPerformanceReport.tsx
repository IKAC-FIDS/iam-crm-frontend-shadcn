import { useState } from 'react'
import { Link } from 'react-router-dom'
import { IdentityAvatar } from '@/components/shared/IdentityAvatar'
import { SurfaceCard } from '@/components/shared/SurfaceCard'
import type { MonthlyMember, MonthlyReport, MonthlyStats } from '../api/monthlyReports'

const number = new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 1 })
const format = (v: number | null | undefined) => v == null ? '—' : number.format(v)
const cell = 'border-b border-[var(--app-divider)] px-3 py-3 text-start whitespace-nowrap'

function Difference({ stats, metric }: { stats: MonthlyStats; metric: string }) {
  const comparison = stats.comparisons[metric]
  return <div className="space-y-1 text-[11px] text-[var(--app-text-secondary)]">
    <div>ماه قبل: {format(stats.previous[metric])} | تغییر: {format(comparison?.previous.delta)} ({format(comparison?.previous.percent)}٪)</div>
    <div>میانگین {format(stats.historyMonths)} ماه: {format(stats.average[metric])} | تغییر: {format(comparison?.average.percent)}٪</div>
  </div>
}

function Customers({ member, onlyNew = false }: { member: MonthlyMember; onlyNew?: boolean }) {
  return <ul className="mt-3 grid gap-2" aria-label={`مشتریان ${member.user.fullName}`}>
    {member.customers.filter((c) => !onlyNew || c.isNew).map((customer) => <li key={customer.id} className="flex items-center gap-2 rounded-lg bg-[var(--app-background)] p-2">
      <IdentityAvatar name={customer.brandName || customer.legalName} mediaPath={`/companies/${customer.id}/logo`}
        hasMedia={Boolean(customer.logoObjectKey)} mediaVersion={customer.logoObjectKey} className="size-9" imageClassName="object-contain bg-white" />
      <div className="min-w-0 flex-1 text-xs">
        <Link className="font-bold text-[var(--app-primary)]" to={`/companies/${customer.id}`}>{customer.brandName || customer.legalName}</Link>
        <div>{format(customer.count)} فروش {customer.value !== null ? `· ${format(customer.value)} ریال` : ''}</div>
        <div className="mt-1 flex flex-wrap gap-2">{customer.opportunities.map((o) => <Link key={o.id} to={`/opportunities/${o.id}`} className="underline">{o.title}</Link>)}</div>
      </div>
    </li>)}
  </ul>
}

export function MonthlyPerformanceReport({ data }: { data: MonthlyReport }) {
  const [sort, setSort] = useState({ key: 'wonCount', desc: true })
  const [comparisonMetric, setComparisonMetric] = useState('wonCount')
  const [selectedMember, setSelectedMember] = useState<string>()
  const [visible, setVisible] = useState<string[] | null>(null)
  const [leaderKeys, setLeaderKeys] = useState<string[] | null>(null)
  const columns = data.metrics.filter((m) => !visible || visible.includes(m.key))
  const sorted = [...data.members].sort((a, b) => {
    const av = a.values[sort.key], bv = b.values[sort.key]
    if (av == null) return bv == null ? a.user.id.localeCompare(b.user.id) : 1
    if (bv == null) return -1
    return (sort.desc ? bv - av : av - bv) || a.user.fullName.localeCompare(b.user.fullName, 'fa')
  })
  const metricLabel = data.metrics.find((m) => m.key === comparisonMetric)?.label ?? ''
  const member = data.members.find((m) => m.user.id === selectedMember)
  const summaryMetrics = data.metrics.filter((m) => ['wonValue', 'wonCount', 'customerCount', 'newCustomers', 'activities'].includes(m.key))
  function download() {
    const escape = (v: string) => `"${v.replace(/"/g, '""')}"`
    const safe = (v: string) => /^[=+\-@\t\r]/.test(v) ? `'${v}` : v
    const rows = [['کارشناس', ...columns.map((m) => safe(m.label))], ...sorted.map((m) => [safe(m.user.fullName), ...columns.map((c) => String(m.values[c.key] ?? ''))])]
    const url = URL.createObjectURL(new Blob(['\uFEFF' + rows.map((r) => r.map(escape).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' }))
    const a = document.createElement('a'); a.href = url; a.download = `performance-${data.period.year}-${data.period.month}.csv`; a.click(); URL.revokeObjectURL(url)
  }
  return <div className="grid gap-5">
    <p className="text-xs leading-6 text-[var(--app-text-secondary)]">
      مبنا: مالک فرصت و مبلغ ثبت‌شده فرصت موفق، در ماه موفق‌شدن. مشتری جدید: اولین خرید موفق شرکت در سازمان.
      {data.period.partial ? ' ماه جاری تا امروز است؛ مقایسه ماه قبل برای بازه هم‌طول انجام می‌شود.' : ' مقایسه با ماه کامل قبل انجام می‌شود.'}
      {' '}میانگین، ماه‌های کامل گذشته و ماه‌های بدون فعالیت را شامل می‌شود. «—» یعنی مبنای مقایسه موجود نیست.
      {' '}شاخص فعال‌ها، وضعیت فعلی فرصت‌های ایجادشده در آن ماه است، نه تصویر تاریخی پایان ماه.
      {' '}تعداد مشتریان کل تیم یکتا است و لزوماً با جمع تعداد مشتریان کارشناسان برابر نیست.
    </p>
    <div className="grid gap-3 md:grid-cols-3 xl:grid-cols-5">{summaryMetrics.map((m) => <SurfaceCard key={m.key} className="space-y-3 p-4">
      <h2 className="text-sm font-bold">{m.label}</h2><strong className="block text-xl">{format(data.summary.values[m.key])}{m.financial ? ' ریال' : ''}</strong>
      <Difference stats={data.summary} metric={m.key} />
    </SurfaceCard>)}</div>

    <details className="text-xs"><summary className="cursor-pointer">انتخاب شاخص‌های برترین‌ها</summary><div className="flex flex-wrap gap-3 p-3">
      {data.leaders.map((m) => <label key={m.key} className="flex gap-1"><input type="checkbox" checked={!leaderKeys || leaderKeys.includes(m.key)} onChange={(e) => {
        const current = leaderKeys ?? data.leaders.map((l) => l.key)
        setLeaderKeys(e.target.checked ? [...current, m.key] : current.filter((k) => k !== m.key))
      }} />{m.label}</label>)}
    </div></details>
    <section aria-label="برترین‌های ماه" className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{data.leaders.filter((l) => !leaderKeys || leaderKeys.includes(l.key)).map((leader) => <SurfaceCard key={leader.key} className="p-4">
      <h2 className="mb-3 text-sm font-bold">{['wonCount', 'wonValue'].includes(leader.key) ? 'برترین فروشنده از نظر' : 'برترین'} {leader.label} · {format(leader.value)}{leader.key === 'wonValue' ? ' ریال' : ''}</h2>
      {!leader.userIds.length ? <p className="text-xs">فعالیتی برای انتخاب نفر برتر ثبت نشده است.</p> : leader.userIds.map((id) => {
        const winner = data.members.find((m) => m.user.id === id)!
        return <div key={id} className="mb-3 border-t border-[var(--app-divider)] pt-3">
          <button type="button" className="flex items-center gap-2 text-sm font-bold" onClick={() => setSelectedMember(id)}>
            <IdentityAvatar name={winner.user.fullName} mediaPath={`/users/${id}/avatar`} hasMedia={Boolean(winner.user.avatarObjectKey)} mediaVersion={winner.user.avatarObjectKey} className="size-9" />
            {winner.user.fullName}{leader.userIds.length > 1 ? ' · رتبه مشترک' : ''}
          </button>
          {['wonCount', 'wonValue', 'customerCount', 'newCustomers'].includes(leader.key) ? <Customers member={winner} onlyNew={leader.key === 'newCustomers'} /> : null}
        </div>
      })}
    </SurfaceCard>)}</section>

    <SurfaceCard className="overflow-hidden p-4">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><h2 className="font-bold">مقایسه کارشناسان</h2>
        <button type="button" onClick={download} className="text-sm text-[var(--app-primary)]">خروجی CSV برای اکسل</button>
      </div>
      <details className="mb-3 text-xs"><summary className="cursor-pointer">انتخاب ستون‌ها</summary><div className="flex flex-wrap gap-3 p-3">
        {data.metrics.map((m) => <label key={m.key} className="flex gap-1"><input type="checkbox" checked={!visible || visible.includes(m.key)} onChange={(e) => {
          const current = visible ?? data.metrics.map((c) => c.key)
          setVisible(e.target.checked ? [...current, m.key] : current.filter((k) => k !== m.key))
        }} />{m.label}</label>)}
      </div></details>
      <div className="overflow-x-auto"><table className="w-full text-sm"><caption className="sr-only">عملکرد ماهانه کارشناسان؛ برای مرتب‌سازی عنوان ستون را انتخاب کنید</caption><thead><tr>
        <th className={`${cell} sticky start-0 z-10 bg-[var(--app-surface)]`}>کارشناس</th>
        {columns.map((m) => <th key={m.key} className={cell} aria-sort={sort.key === m.key ? sort.desc ? 'descending' : 'ascending' : 'none'}>
          <button type="button" onClick={() => setSort({ key: m.key, desc: sort.key === m.key ? !sort.desc : true })}>{m.label} {sort.key === m.key ? sort.desc ? '↓' : '↑' : ''}</button>
        </th>)}
      </tr></thead><tbody>{sorted.map((m) => <tr key={m.user.id}>
        <th className={`${cell} sticky start-0 bg-[var(--app-surface)]`}><button type="button" className="text-[var(--app-primary)]" onClick={() => setSelectedMember(m.user.id)}>{m.user.fullName}</button></th>
        {columns.map((c) => { const max = Math.max(0, ...data.members.map((row) => row.values[c.key] ?? 0)); return <td key={c.key} className={`${cell} ${max > 0 && m.values[c.key] === max ? 'font-bold text-[var(--app-primary)]' : ''}`}>
          <button type="button" onClick={() => { setSelectedMember(m.user.id); setComparisonMetric(c.key) }}>{format(m.values[c.key])}{c.key.endsWith('Rate') ? '٪' : ''}</button>
        </td> })}
      </tr>)}</tbody><tfoot><tr><th className={cell}>جمع / نرخ کل تیم</th>{columns.map((c) => <td key={c.key} className={cell}>{format(data.summary.values[c.key])}</td>)}</tr></tfoot></table></div>
      {!data.members.length ? <p className="p-4">عضوی در تیم انتخاب‌شده وجود ندارد.</p> : null}
    </SurfaceCard>

    <SurfaceCard className="overflow-hidden p-4"><h2 className="mb-3 font-bold">مقایسه زمانی شاخص</h2>
      <label className="text-sm">شاخص <select aria-label="شاخص مقایسه" value={comparisonMetric} onChange={(e) => setComparisonMetric(e.target.value)} className="rounded border bg-[var(--app-surface)] p-2">
        {data.metrics.map((m) => <option key={m.key} value={m.key}>{m.label}</option>)}
      </select></label>
      <div className="mt-3 overflow-x-auto"><table className="w-full text-sm"><thead><tr>{['کارشناس', 'این ماه', data.period.partial ? 'ماه قبل تا همین مدت' : 'ماه قبل', 'تغییر درصدی', 'کل ماه قبل', 'میانگین گذشته', 'تغییر با میانگین', 'ماه‌های مبنا'].map((h) => <th key={h} className={cell}>{h}</th>)}</tr></thead>
        <tbody>{sorted.map((m) => <tr key={m.user.id}>{[m.user.fullName, format(m.values[comparisonMetric]), format(m.previous[comparisonMetric]), format(m.comparisons[comparisonMetric]?.previous.percent), format(m.previousFull[comparisonMetric]), format(m.average[comparisonMetric]), format(m.comparisons[comparisonMetric]?.average.percent), format(m.historyMonths)].map((v, i) => <td key={i} className={cell}>{v}</td>)}</tr>)}</tbody>
      </table></div>
    </SurfaceCard>

    <SurfaceCard className="p-4"><h2 className="mb-3 font-bold">روند ماهانه · {metricLabel}</h2><div className="flex flex-wrap gap-3">{data.trend.map((p) => <div key={`${p.year}-${p.month}`} className="rounded border border-[var(--app-divider)] p-3 text-xs"><div>{format(p.year)}/{format(p.month)}</div><strong>{format(p.values[comparisonMetric])}</strong></div>)}</div></SurfaceCard>
    {member ? <SurfaceCard className="p-4" role="region" aria-label={`جزئیات ${member.user.fullName}`}>
      <div className="flex justify-between"><h2 className="font-bold">جزئیات {member.user.fullName}</h2><button type="button" onClick={() => setSelectedMember(undefined)}>بستن</button></div>
      <p className="my-2 text-sm">{metricLabel}: {format(member.values[comparisonMetric])}</p><Difference stats={member} metric={comparisonMetric} />
      {['wonCount', 'wonValue', 'averageSale', 'customerCount', 'newCustomers'].includes(comparisonMetric)
        ? <Customers member={member} onlyNew={comparisonMetric === 'newCustomers'} />
        : <ul className="mt-3 grid gap-2">{(member.evidence[comparisonMetric === 'activeCreatedValue' ? 'activeCreatedCount' : comparisonMetric] ?? []).map((row) => <li key={row.id}><Link to={row.href} className="text-sm text-[var(--app-primary)] underline">{row.label} · {row.id.slice(0, 8)}</Link></li>)}</ul>}
    </SurfaceCard> : null}
  </div>
}
