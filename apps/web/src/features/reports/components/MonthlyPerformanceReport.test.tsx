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
  it('shows tied winners and each winner’s own customer logo, amount and opportunity link', () => {
    render(<MemoryRouter><MonthlyPerformanceReport data={data} /></MemoryRouter>)
    const leaders = screen.getByRole('region', { name: 'برترین‌های ماه' })
    expect(within(leaders).getAllByText(/رتبه مشترک/)).toHaveLength(2)
    expect(within(leaders).getByLabelText('تصویر مشتری الف')).toBeInTheDocument()
    expect(within(leaders).getByLabelText('تصویر مشتری ب')).toBeInTheDocument()
    expect(within(leaders).getByRole('link', { name: 'فروش الف' })).toHaveAttribute('href', '/opportunities/opp-0')
    expect(within(leaders).getAllByText(/ریال/).length).toBeGreaterThan(1)
  })
  it('sorts the comparison table and opens per-member details', () => {
    render(<MemoryRouter><MonthlyPerformanceReport data={data} /></MemoryRouter>)
    const table = screen.getByRole('table', { name: /عملکرد ماهانه کارشناسان/ })
    fireEvent.click(within(table).getByRole('button', { name: /مبلغ فروش/ }))
    expect(within(table).getByRole('columnheader', { name: /مبلغ فروش/ })).toHaveAttribute('aria-sort', 'descending')
    fireEvent.click(within(table).getByRole('button', { name: 'الف' }))
    expect(screen.getByRole('region', { name: 'جزئیات الف' })).toBeVisible()
  })
})
