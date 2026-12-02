import { describe, expect, it } from 'vitest'
import { compactReportMoney, exactReportMoney, formatReportMoney } from './reportMoney'

describe('report money presentation', () => {
  it('converts rials to tomans and expresses large amounts in named groups', () => {
    expect(formatReportMoney(45_000_000_000)).toBe('۴ میلیارد و ۵۰۰ میلیون تومان')
    expect(formatReportMoney(450_000_000)).toBe('۴۵ میلیون تومان')
    expect(formatReportMoney(45_000)).toBe('۴ هزار و ۵۰۰ تومان')
  })
  it('rounds discarded groups without an approximate prefix', () => {
    expect(formatReportMoney(43_740_660_000)).toBe('۴ میلیارد و ۳۷۴ میلیون تومان')
    expect(formatReportMoney(43_750_000_000)).toBe('۴ میلیارد و ۳۷۵ میلیون تومان')
    expect(exactReportMoney(43_740_660_000)).toContain('۴٬۳۷۴٬۰۶۶٬۰۰۰ تومان')
    expect(exactReportMoney(43_740_660_000)).toContain('۴۳٬۷۴۰٬۶۶۰٬۰۰۰ ریال')
  })
  it('keeps chart labels short by using one unit', () => {
    expect(compactReportMoney(43_740_660_000)).toBe('۴٫۴ میلیارد')
    expect(compactReportMoney(450_000_000)).toBe('۴۵ میلیون')
    expect(compactReportMoney(45_000)).toBe('۴٫۵ هزار')
    expect(compactReportMoney(null)).toBe('—')
  })
  it('preserves zero, negative amounts, fractions and missing permissions', () => {
    expect(formatReportMoney(0)).toBe('۰ تومان')
    expect(formatReportMoney(-450_000_000)).toBe('منفی ۴۵ میلیون تومان')
    expect(formatReportMoney(45_000)).toBe('۴ هزار و ۵۰۰ تومان')
    expect(exactReportMoney(1.25)).toBe('۰٫۱۲۵ تومان (۱٫۲۵ ریال)')
    expect(formatReportMoney(null)).toBe('—')
    expect(formatReportMoney(NaN)).toBe('—')
  })
})
