import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { MonthlyPerformanceReport } from './MonthlyPerformanceReport'
import type { MonthlyReport, MonthlyStats } from '../api/monthlyReports'

vi.mock('@/components/shared/IdentityAvatar', () => ({ IdentityAvatar: ({ name }: { name: string }) => <span aria-label={`تصویر ${name}`} /> }))

const stats: MonthlyStats = {
  values: { wonCount: 1, wonValue: 100 }, previous: { wonCount: 0, wonValue: 0 },
  previousFull: { wonCount: 0, wonValue: 0 }, average: { wonCount: 0.5, wonValue: 50 }, historyMonths: 2,
  comparisons: Object.fromEntries(['wonCount', 'wonValue'].map((key) => [key, {
    previous: { value: 0, delta: 1, percent: null }, average: { value: 0.5, delta: 0.5, percent: 100 },
  }])),
}
const data: MonthlyReport = {
  period: { year: 1405, month: 8, timezone: 'Asia/Tehran', start: '', end: '', cutoff: '', partial: false, previousStart: '', previousEnd: '' },
  financialVisible: true, summary: stats,
  metrics: [{ key: 'wonCount', label: 'تعداد فروش', financial: false }, { key: 'wonValue', label: 'مبلغ فروش', financial: true }],
  members: ['الف', 'ب'].map((name, i) => ({ ...stats, user: { id: String(i), fullName: name }, evidence: {},
    customers: [{ id: `company-${i}`, legalName: `مشتری ${name}`, brandName: null, logoObjectKey: 'logo', value: 100, count: 1, isNew: true,
      opportunities: [{ id: `opp-${i}`, title: `فروش ${name}` }] }] })),
  leaders: [{ key: 'wonValue', label: 'مبلغ فروش', value: 100, userIds: ['0', '1'] }], trend: [],
}
describe('monthly comparison report', () => {
  it('keeps customer lists collapsed and opens each tied winner’s own details', () => {
    render(<MemoryRouter><MonthlyPerformanceReport data={data} /></MemoryRouter>)
    const leaders = screen.getByRole('region', { name: 'برترین‌های ماه' })
    expect(within(leaders).getAllByText(/رتبه مشترک/)).toHaveLength(2)
    expect(screen.queryByLabelText('تصویر مشتری الف')).not.toBeInTheDocument()
    fireEvent.click(within(leaders).getByRole('button', { name: 'جزئیات مبلغ فروش الف' }))
    const dialog = screen.getByRole('dialog', { name: 'جزئیات الف' })
    expect(within(dialog).getByLabelText('تصویر مشتری الف')).toBeInTheDocument()
    expect(within(dialog).queryByLabelText('تصویر مشتری ب')).not.toBeInTheDocument()
    fireEvent.click(within(dialog).getByText('مشاهده فرصت‌های فروش'))
    expect(within(dialog).getByRole('link', { name: 'فروش الف' })).toHaveAttribute('href', '/opportunities/opp-0')
    expect(within(dialog).getAllByText(/تومان/).length).toBeGreaterThan(0)
  })
  it('sorts the comparison table and opens per-member details', () => {
    render(<MemoryRouter><MonthlyPerformanceReport data={data} /></MemoryRouter>)
    const table = screen.getByRole('table', { name: /عملکرد ماهانه کارشناسان/ })
    fireEvent.click(within(table).getByRole('button', { name: /مبلغ فروش/ }))
    expect(within(table).getByRole('columnheader', { name: /مبلغ فروش/ })).toHaveAttribute('aria-sort', 'descending')
    fireEvent.click(within(table).getByRole('button', { name: 'الف' }))
    expect(screen.getByRole('dialog', { name: 'جزئیات الف' })).toBeVisible()
  })
  it('does not show zero-only rankings or all activity columns by default', () => {
    const empty = { ...data, leaders: [...data.leaders, { key: 'activity:CUSTOM', label: 'فعالیت اختصاصی', value: 0, userIds: [] }],
      metrics: [...data.metrics, { key: 'activity:CUSTOM', label: 'فعالیت اختصاصی', financial: false }] }
    render(<MemoryRouter><MonthlyPerformanceReport data={empty} /></MemoryRouter>)
    expect(screen.queryByRole('heading', { name: /فعالیت اختصاصی/ })).not.toBeInTheDocument()
    const table = screen.getByRole('table', { name: /عملکرد ماهانه کارشناسان/ })
    expect(within(table).queryByRole('columnheader', { name: 'فعالیت اختصاصی' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'همه شاخص‌ها' }))
    expect(within(table).getByRole('columnheader', { name: 'فعالیت اختصاصی' })).toBeInTheDocument()
  })
})
